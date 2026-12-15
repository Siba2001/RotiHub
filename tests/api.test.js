import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../server/index.js';

function startTestServer() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rotihub-test-'));
  const dbPath = path.join(tempDir, 'test.db');

  const { app, db } = createApp(
    {
      dbPath,
      port: 0,
      nodeEnv: 'test',
      sessionSecret: 'test-session-secret-that-is-over-32-chars-long',
    },
    { isTest: true }
  );

  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const baseUrl = `http://127.0.0.1:${address.port}`;
      resolve({
        baseUrl,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              db.close();
              fs.rmSync(tempDir, { recursive: true, force: true });
              done();
            });
          }),
      });
    });
  });
}

test('Roti Hub API security, dynamic menu, live location & WhatsApp order flow', async () => {
  const srv = await startTestServer();
  try {
    // 1. Public storefront loads seeded banner items dynamically
    const storefrontRes = await fetch(`${srv.baseUrl}/api/storefront`);
    assert.equal(storefrontRes.status, 200);
    const storefront = await storefrontRes.json();
    assert.equal(storefront.settings.shopName, 'Roti Hub');
    assert.equal(storefront.settings.minOrderAmount, 100);
    assert.ok(storefront.menuItems.some((i) => i.name === 'Roti'));
    assert.ok(storefront.menuItems.some((i) => i.name === 'Dalma'));

    // 2. Unauthenticated admin access is rejected
    const unauthRes = await fetch(`${srv.baseUrl}/api/admin/orders`);
    assert.equal(unauthRes.status, 401);

    // 3. First-time admin setup succeeds & sets HttpOnly session cookie
    const setupRes = await fetch(`${srv.baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner_admin', password: 'StrongPassword123!' }),
    });
    assert.equal(setupRes.status, 201);
    const setCookieHeader = setupRes.headers.get('set-cookie');
    assert.ok(setCookieHeader && setCookieHeader.includes('rotihub_admin_session='));
    assert.ok(setCookieHeader.includes('HttpOnly'));
    const sessionCookie = setCookieHeader.split(';')[0];

    // Second setup attempt must be blocked
    const secondSetup = await fetch(`${srv.baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'hacker', password: 'Password123!' }),
    });
    assert.equal(secondSetup.status, 403);

    // 4. Reject unsafe image URL (XSS vector)
    const badImageRes = await fetch(`${srv.baseUrl}/api/admin/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({
        name: 'Bad Item',
        category: 'Breads',
        price: 20,
        imageUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(badImageRes.status, 400);

    // 5. Admin creates a daily limited-stock special item
    const createItemRes = await fetch(`${srv.baseUrl}/api/admin/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({
        name: 'Ghee Roti',
        category: 'Breads',
        description: 'Pure cow ghee tawa roti',
        price: 15,
        unit: 'piece',
        dailyStock: 10,
        isAvailable: true,
        isDailySpecial: true,
      }),
    });
    assert.equal(createItemRes.status, 201);
    const { item: gheeRoti } = await createItemRes.json();

    // 6. Reject order below minimum order amount
    const belowMinRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Suman Patnaik',
        customerPhone: '9876543210',
        deliveryAddress: 'Main Road, Digapahandi',
        items: [{ menuItemId: gheeRoti.id, quantity: 2 }], // 30 < 100
      }),
    });
    assert.equal(belowMinRes.status, 400);

    // 7. Submit valid order with live GPS coordinates
    const paneer = storefront.menuItems.find((i) => i.name === 'Paneer');
    const orderRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Suman Patnaik',
        customerPhone: '9876543210',
        deliveryAddress: 'Ward 4, Near Bus Stand, Digapahandi',
        landmark: 'Opposite SBI ATM',
        latitude: 19.373215,
        longitude: 84.57421,
        locationAccuracy: 14,
        notes: 'Send hot rotis',
        items: [
          { menuItemId: gheeRoti.id, quantity: 4 }, // 60
          { menuItemId: paneer.id, quantity: 1 }, // 90
        ],
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderPayload = await orderRes.json();

    assert.equal(orderPayload.order.subtotal, 150);
    assert.equal(orderPayload.order.totalAmount, 150);
    assert.ok(orderPayload.whatsappUrl.startsWith('https://wa.me/918328877683?text='));
    assert.ok(orderPayload.whatsappText.includes('Ghee Roti x 4'));
    assert.ok(orderPayload.whatsappText.includes('Paneer x 1'));
    assert.ok(orderPayload.whatsappText.includes('https://www.google.com/maps?q=19.373215,84.574210'));

    // Stock should decrement from 10 to 6
    const updatedStorefront = await (await fetch(`${srv.baseUrl}/api/storefront`)).json();
    const updatedGheeRoti = updatedStorefront.menuItems.find((i) => i.id === gheeRoti.id);
    assert.equal(updatedGheeRoti.dailyStock, 6);

    // 8. Admin updates order status & public tracker reflects status without leaking PII
    const patchRes = await fetch(`${srv.baseUrl}/api/admin/orders/${orderPayload.order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ status: 'out_for_delivery' }),
    });
    assert.equal(patchRes.status, 200);

    const trackRes = await fetch(`${srv.baseUrl}/api/orders/${orderPayload.order.orderCode}/status`);
    assert.equal(trackRes.status, 200);
    const tracked = await trackRes.json();
    assert.equal(tracked.status, 'out_for_delivery');
    assert.equal(tracked.deliveryAddress, undefined);
    assert.equal(tracked.customerPhone, undefined);
  } finally {
    await srv.close();
  }
});

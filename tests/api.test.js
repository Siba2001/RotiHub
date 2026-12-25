import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import authHandler from '../api/auth.js';
import storefrontHandler from '../api/storefront.js';
import ordersHandler from '../api/orders.js';
import adminHandler from '../api/admin.js';
import { closeCachedDb, getDb } from '../api/_lib/db.js';
import { createRepositories } from '../api/_lib/repositories.js';

function startVercelApiTestServer() {
  const routes = new Map([
    ['/api/auth', authHandler],
    ['/api/storefront', storefrontHandler],
    ['/api/orders', ordersHandler],
    ['/api/admin', adminHandler],
  ]);

  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || '').split('?')[0];
    const handler = routes.get(pathname);
    if (!handler) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    await handler(req, res);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

test('Vercel + Turso API routes: auth, menu XSS check, order creation, GPS WhatsApp & yesterday deliveries', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rotihub-turso-test-'));
  const tempDbFile = path.join(tempDir, 'test.db');

  const prevEnv = {
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,
    ADMIN_USERNAME: process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    SESSION_SECRET: process.env.SESSION_SECRET,
  };

  process.env.TURSO_DATABASE_URL = `file:${tempDbFile}`;
  delete process.env.TURSO_AUTH_TOKEN;
  process.env.ADMIN_USERNAME = 'rotihub_owner';
  process.env.ADMIN_PASSWORD = 'VeryStrongPassword#2026';
  process.env.SESSION_SECRET = 'test-vercel-session-secret-key-32-chars';

  const srv = await startVercelApiTestServer();
  try {
    // 1. Storefront loads seeded Roti Hub menu & settings
    const sfRes = await fetch(`${srv.baseUrl}/api/storefront`);
    assert.equal(sfRes.status, 200);
    const sf = await sfRes.json();
    assert.equal(sf.settings.shopName, 'Roti Hub');
    assert.equal(sf.settings.minOrderAmount, 100);
    assert.ok(sf.menuItems.some((m) => m.name === 'Roti'));
    assert.ok(sf.menuItems.some((m) => m.name === 'Dalma'));

    // 2. Unauthenticated admin access rejected with 401
    const unauthAdmin = await fetch(`${srv.baseUrl}/api/admin?resource=dashboard`);
    assert.equal(unauthAdmin.status, 401);

    // 3. Wrong password rejected with 401; valid credentials issue HttpOnly cookie
    const badLogin = await fetch(`${srv.baseUrl}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username: 'rotihub_owner', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${srv.baseUrl}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'login',
        username: 'rotihub_owner',
        password: 'VeryStrongPassword#2026',
      }),
    });
    assert.equal(goodLogin.status, 200);
    const cookieHeader = goodLogin.headers.get('set-cookie');
    assert.ok(cookieHeader && cookieHeader.includes('HttpOnly'));
    const cookie = cookieHeader.split(';')[0];

    // 4. Reject XSS imageUrl
    const badItemRes = await fetch(`${srv.baseUrl}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        resource: 'menu',
        name: 'Bad Item',
        category: 'Breads',
        price: 20,
        imageUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(badItemRes.status, 400);

    // 5. Create limited-stock daily item
    const createRes = await fetch(`${srv.baseUrl}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        resource: 'menu',
        name: 'Ghee Roti',
        category: 'Breads',
        price: 15,
        unit: 'piece',
        dailyStock: 10,
        isAvailable: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const { item: gheeRoti } = await createRes.json();

    // 6. Reject below min order
    const lowOrderRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Suman',
        customerPhone: '9876543210',
        deliveryAddress: 'Main Road, Digapahandi',
        items: [{ menuItemId: gheeRoti.id, quantity: 2 }],
      }),
    });
    assert.equal(lowOrderRes.status, 400);

    // 7. Submit valid order with live GPS coordinates
    const paneer = sf.menuItems.find((i) => i.name === 'Paneer');
    const orderRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Suman Patnaik',
        customerPhone: '9876543210',
        deliveryAddress: 'Ward 4, Digapahandi',
        landmark: 'Near Bus Stand',
        latitude: 19.373215,
        longitude: 84.57421,
        locationAccuracy: 12,
        items: [
          { menuItemId: gheeRoti.id, quantity: 4 },
          { menuItemId: paneer.id, quantity: 1 },
        ],
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderPayload = await orderRes.json();
    assert.equal(orderPayload.order.subtotal, 150);
    assert.ok(orderPayload.whatsappUrl.startsWith('https://wa.me/918328877683?text='));
    assert.ok(orderPayload.whatsappText.includes('Ghee Roti x 4'));
    assert.ok(orderPayload.whatsappText.includes('https://www.google.com/maps?q=19.373215,84.574210'));

    // Stock decremented from 10 to 6
    const sfAfter = await (await fetch(`${srv.baseUrl}/api/storefront`)).json();
    const updatedGhee = sfAfter.menuItems.find((i) => i.id === gheeRoti.id);
    assert.equal(updatedGhee.dailyStock, 6);

    // 8. Admin updates status & public tracker reflects status without leaking PII
    const patchRes = await fetch(`${srv.baseUrl}/api/admin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        resource: 'order_status',
        id: orderPayload.order.id,
        status: 'delivered',
      }),
    });
    assert.equal(patchRes.status, 200);

    const trackRes = await fetch(
      `${srv.baseUrl}/api/orders?code=${encodeURIComponent(orderPayload.order.orderCode)}`
    );
    assert.equal(trackRes.status, 200);
    const tracked = await trackRes.json();
    assert.equal(tracked.status, 'delivered');
    assert.equal(tracked.deliveryAddress, undefined);

    // 9. Verify yesterday's delivery stats aggregation
    const directClient = await getDb();
    await directClient.execute({
      sql: `INSERT INTO orders (
        order_code, customer_name, customer_phone, delivery_address,
        subtotal, delivery_fee, total_amount, status, created_at, updated_at
      ) VALUES (
        'RH-20261224-ABCD', 'Ramesh', '9876543211', 'Digapahandi',
        220, 0, 220, 'delivered', datetime('now', '-1 day'), datetime('now', '-1 day')
      )`,
      args: [],
    });
    const directRepos = createRepositories(directClient);
    const stats = await directRepos.getOrderStats();
    assert.equal(stats.todayDeliveries, 1);
    assert.equal(stats.yesterdayDeliveries, 1);
    assert.equal(stats.yesterdayDeliveredRevenue, 220);
  } finally {
    await srv.close();
    await closeCachedDb();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
    } catch {
      // Ignore delayed Windows file handle release in OS temp directory
    }
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

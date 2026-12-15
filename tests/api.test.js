import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import authHandler from '../api/auth.js';
import { createStoreService } from '../src/services/storage.js';

function startAuthTestServer() {
  const server = http.createServer((req, res) => authHandler(req, res));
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

test('Vercel serverless /api/auth verifies .env credentials with HttpOnly cookies', async () => {
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  const prevSecret = process.env.SESSION_SECRET;

  process.env.ADMIN_USERNAME = 'rotihub_owner';
  process.env.ADMIN_PASSWORD = 'VeryStrongPassword#2026';
  process.env.SESSION_SECRET = 'test-vercel-session-secret-key-32-chars';

  const srv = await startAuthTestServer();
  try {
    // 1. Unauthenticated status check
    const initial = await (await fetch(srv.baseUrl)).json();
    assert.equal(initial.configured, true);
    assert.equal(initial.authenticated, false);

    // 2. Wrong password rejected with 401
    const badLogin = await fetch(srv.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username: 'rotihub_owner', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    // 3. Correct .env credentials issue HttpOnly signed cookie
    const goodLogin = await fetch(srv.baseUrl, {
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
    assert.ok(cookieHeader && cookieHeader.includes('rotihub_admin_session='));
    assert.ok(cookieHeader.includes('HttpOnly'));
    const cookie = cookieHeader.split(';')[0];

    // 4. Authenticated status check passes with cookie
    const authed = await (await fetch(srv.baseUrl, { headers: { Cookie: cookie } })).json();
    assert.equal(authed.authenticated, true);
    assert.equal(authed.user.username, 'rotihub_owner');

    // 5. Logout clears cookie
    const logoutRes = await fetch(srv.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ action: 'logout' }),
    });
    assert.equal(logoutRes.status, 200);
    const cleared = logoutRes.headers.get('set-cookie');
    assert.ok(cleared && cleared.includes('Max-Age=0'));
  } finally {
    await srv.close();
    if (prevUser === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = prevUser;
    if (prevPass === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPass;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
  }
});

test('Client storage service enforces XSS rules, min order, stock, GPS & WhatsApp formatting', () => {
  const store = createStoreService();
  const storefront = store.getStorefront();

  assert.equal(storefront.settings.shopName, 'Roti Hub');
  assert.equal(storefront.settings.minOrderAmount, 100);
  assert.ok(storefront.menuItems.some((m) => m.name === 'Roti'));
  assert.ok(storefront.menuItems.some((m) => m.name === 'Dalma'));

  // Reject XSS imageUrl
  assert.throws(() => {
    store.createMenuItem({
      name: 'Unsafe',
      category: 'Breads',
      price: 20,
      imageUrl: 'javascript:alert(1)',
    });
  }, /http:\/\//i);

  const special = store.createMenuItem({
    name: 'Ghee Roti',
    category: 'Breads',
    price: 15,
    unit: 'piece',
    dailyStock: 10,
    isAvailable: true,
  });

  // Reject below min order
  assert.throws(() => {
    store.createOrder({
      customerName: 'Suman',
      customerPhone: '9876543210',
      deliveryAddress: 'Main Road, Digapahandi',
      items: [{ menuItemId: special.id, quantity: 2 }],
    });
  }, /Minimum order/);

  // Create valid order with GPS coordinates
  const paneer = storefront.menuItems.find((i) => i.name === 'Paneer');
  const result = store.createOrder({
    customerName: 'Suman Patnaik',
    customerPhone: '9876543210',
    deliveryAddress: 'Ward 4, Digapahandi',
    landmark: 'Near Bus Stand',
    latitude: 19.373215,
    longitude: 84.57421,
    locationAccuracy: 12,
    items: [
      { menuItemId: special.id, quantity: 4 },
      { menuItemId: paneer.id, quantity: 1 },
    ],
  });

  assert.equal(result.order.subtotal, 150);
  assert.ok(result.whatsappUrl.startsWith('https://wa.me/918328877683?text='));
  assert.ok(result.whatsappText.includes('Ghee Roti x 4'));
  assert.ok(result.whatsappText.includes('https://www.google.com/maps?q=19.373215,84.574210'));

  // Stock decremented from 10 to 6
  const updated = store.listMenuItems().find((i) => i.id === special.id);
  assert.equal(updated.dailyStock, 6);

  // Order status update & tracking
  store.updateOrderStatus(result.order.id, 'out_for_delivery');
  const tracked = store.getOrderStatus(result.order.orderCode);
  assert.equal(tracked.status, 'out_for_delivery');
});

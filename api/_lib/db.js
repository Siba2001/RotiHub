import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import initialData from '../../src/config/initial-data.json' with { type: 'json' };

let cachedClient = null;
let cachedUrl = '';
let initPromise = null;

export function getDbConfig() {
  const url = process.env.TURSO_DATABASE_URL?.trim() || '';
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || '';

  if (url) {
    return { url, authToken: authToken || undefined, isCloud: true };
  }

  if (process.env.VERCEL) {
    const err = new Error(
      'Turso database is not configured. Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Project Settings -> Environment Variables.'
    );
    err.statusCode = 503;
    throw err;
  }

  const dataDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  return { url: `file:${path.join(dataDir, 'rotihub.db')}`, authToken: undefined, isCloud: false };
}

export function createDbClient(customConfig = null) {
  const cfg = customConfig || getDbConfig();
  return createClient({
    url: cfg.url,
    authToken: cfg.authToken,
  });
}

export async function initializeSchema(client) {
  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS menu_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price REAL NOT NULL CHECK (price >= 0),
        unit TEXT NOT NULL DEFAULT 'plate',
        illustration_key TEXT NOT NULL DEFAULT 'roti',
        image_url TEXT NOT NULL DEFAULT '',
        is_available INTEGER NOT NULL DEFAULT 1,
        is_daily_special INTEGER NOT NULL DEFAULT 0,
        daily_stock INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_code TEXT NOT NULL UNIQUE,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        delivery_address TEXT NOT NULL,
        landmark TEXT NOT NULL DEFAULT '',
        latitude REAL,
        longitude REAL,
        location_accuracy REAL,
        live_location_url TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        subtotal REAL NOT NULL CHECK (subtotal >= 0),
        delivery_fee REAL NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
        total_amount REAL NOT NULL CHECK (total_amount >= 0),
        status TEXT NOT NULL DEFAULT 'pending',
        whatsapp_sent INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
        item_name TEXT NOT NULL,
        unit_price REAL NOT NULL CHECK (unit_price >= 0),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        line_total REAL NOT NULL CHECK (line_total >= 0)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
      `CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone)`,
      `CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_menu_items_available ON menu_items(is_available, sort_order)`,
    ],
    'write'
  );

  // Seed default shop settings if missing
  const settingMap = {
    shop_name: initialData.settings.shopName,
    tagline: initialData.settings.tagline,
    whatsapp_number: initialData.settings.whatsappNumber,
    display_phone: initialData.settings.displayPhone,
    currency_symbol: initialData.settings.currencySymbol,
    min_order_amount: String(initialData.settings.minOrderAmount),
    delivery_fee: String(initialData.settings.deliveryFee),
    delivery_area: initialData.settings.deliveryArea,
    free_delivery_text: initialData.settings.freeDeliveryText,
    opening_hours: initialData.settings.openingHours,
    daily_notice: initialData.settings.dailyNotice,
    is_shop_open: String(initialData.settings.isShopOpen),
  };

  await client.batch(
    Object.entries(settingMap).map(([key, value]) => ({
      sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      args: [key, value],
    })),
    'write'
  );

  // Seed initial menu items only when menu_items table is empty
  const countRes = await client.execute('SELECT COUNT(*) AS count FROM menu_items');
  const count = Number(countRes.rows[0]?.count || 0);
  if (count === 0) {
    await client.batch(
      initialData.menuItems.map((item) => ({
        sql: `INSERT INTO menu_items (
          name, category, description, price, unit, illustration_key,
          image_url, is_available, is_daily_special, daily_stock, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          item.name,
          item.category,
          item.description || '',
          Number(item.price),
          item.unit || 'plate',
          item.illustrationKey || 'roti',
          item.imageUrl || '',
          item.isAvailable ? 1 : 0,
          item.isDailySpecial ? 1 : 0,
          item.dailyStock ?? null,
          Number(item.sortOrder ?? 0),
        ],
      })),
      'write'
    );
  }
}

export async function getDb() {
  const cfg = getDbConfig();
  if (!cachedClient || cachedUrl !== cfg.url) {
    cachedClient = createDbClient(cfg);
    cachedUrl = cfg.url;
    initPromise = null;
  }
  if (!initPromise) {
    initPromise = initializeSchema(cachedClient).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return cachedClient;
}

export async function closeCachedDb() {
  if (cachedClient) {
    cachedClient.close();
    cachedClient = null;
    cachedUrl = '';
    initPromise = null;
  }
}

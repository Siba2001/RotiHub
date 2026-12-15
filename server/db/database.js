import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createDatabase(config) {
  const db = new DatabaseSync(config.dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS menu_items (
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
    );

    CREATE TABLE IF NOT EXISTS orders (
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
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
      item_name TEXT NOT NULL,
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total REAL NOT NULL CHECK (line_total >= 0)
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_menu_items_available ON menu_items(is_available, sort_order);
  `);

  seedInitialData(db, config);
  return db;
}

function seedInitialData(db, config) {
  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)
  `);
  for (const [key, value] of Object.entries(config.initialShopSettings)) {
    insertSetting.run(key, String(value));
  }

  const menuCountRow = db.prepare('SELECT COUNT(*) AS count FROM menu_items').get();
  if (menuCountRow.count === 0) {
    const catalogPath = path.resolve(__dirname, '../config/default-catalog.json');
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    const insertItem = db.prepare(`
      INSERT INTO menu_items (
        name, category, description, price, unit, illustration_key,
        image_url, is_available, is_daily_special, daily_stock, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of catalog) {
      insertItem.run(
        item.name,
        item.category,
        item.description || '',
        Number(item.price),
        item.unit || 'plate',
        item.illustration_key || 'roti',
        item.image_url || '',
        item.is_available ? 1 : 0,
        item.is_daily_special ? 1 : 0,
        item.daily_stock ?? null,
        Number(item.sort_order ?? 0)
      );
    }
  }

  const adminCountRow = db.prepare('SELECT COUNT(*) AS count FROM admin_users').get();
  if (
    adminCountRow.count === 0 &&
    config.adminBootstrap.username &&
    config.adminBootstrap.password &&
    config.adminBootstrap.password.length >= 8
  ) {
    const passwordHash = hashPassword(config.adminBootstrap.password);
    db.prepare(`
      INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, 'owner')
    `).run(config.adminBootstrap.username, passwordHash);
  }
}

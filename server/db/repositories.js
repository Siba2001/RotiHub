import crypto from 'node:crypto';
import { buildLiveLocationUrl, buildOrderWhatsAppUrl } from '../utils/whatsapp.js';

export const VALID_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

function mapMenuItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: Number(row.price),
    unit: row.unit,
    illustrationKey: row.illustration_key,
    imageUrl: row.image_url,
    isAvailable: Boolean(row.is_available),
    isDailySpecial: Boolean(row.is_daily_special),
    dailyStock: row.daily_stock === null ? null : Number(row.daily_stock),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrder(row, items = []) {
  if (!row) return null;
  return {
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deliveryAddress: row.delivery_address,
    landmark: row.landmark,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    locationAccuracy: row.location_accuracy === null ? null : Number(row.location_accuracy),
    liveLocationUrl: row.live_location_url,
    notes: row.notes,
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    totalAmount: Number(row.total_amount),
    status: row.status,
    whatsappSent: Boolean(row.whatsapp_sent),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((item) => ({
      id: item.id,
      menuItemId: item.menu_item_id,
      itemName: item.item_name,
      unitPrice: Number(item.unit_price),
      quantity: Number(item.quantity),
      lineTotal: Number(item.line_total),
    })),
  };
}

function generateOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RH-${y}${m}${d}-${rand}`;
}

export function createRepositories(db) {
  return {
    getSettings() {
      const rows = db.prepare('SELECT key, value FROM settings').all();
      const raw = {};
      for (const row of rows) {
        raw[row.key] = row.value;
      }
      return {
        shopName: raw.shop_name || 'Roti Hub',
        tagline: raw.tagline || '',
        whatsappNumber: raw.whatsapp_number || '',
        displayPhone: raw.display_phone || '',
        currencySymbol: raw.currency_symbol || '₹',
        minOrderAmount: Number(raw.min_order_amount ?? 100),
        deliveryFee: Number(raw.delivery_fee ?? 0),
        deliveryArea: raw.delivery_area || '',
        freeDeliveryText: raw.free_delivery_text || 'Free Delivery',
        openingHours: raw.opening_hours || '',
        dailyNotice: raw.daily_notice || '',
        isShopOpen: raw.is_shop_open !== 'false',
      };
    },

    updateSettings(patch) {
      const mapping = {
        shopName: 'shop_name',
        tagline: 'tagline',
        whatsappNumber: 'whatsapp_number',
        displayPhone: 'display_phone',
        currencySymbol: 'currency_symbol',
        minOrderAmount: 'min_order_amount',
        deliveryFee: 'delivery_fee',
        deliveryArea: 'delivery_area',
        freeDeliveryText: 'free_delivery_text',
        openingHours: 'opening_hours',
        dailyNotice: 'daily_notice',
        isShopOpen: 'is_shop_open',
      };

      const stmt = db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `);

      db.exec('BEGIN');
      try {
        for (const [prop, dbKey] of Object.entries(mapping)) {
          if (patch[prop] !== undefined) {
            stmt.run(dbKey, String(patch[prop]));
          }
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      return this.getSettings();
    },

    listMenuItems({ onlyAvailable = false } = {}) {
      const sql = onlyAvailable
        ? 'SELECT * FROM menu_items WHERE is_available = 1 ORDER BY sort_order ASC, id ASC'
        : 'SELECT * FROM menu_items ORDER BY sort_order ASC, id ASC';
      return db.prepare(sql).all().map(mapMenuItem);
    },

    getMenuItemById(id) {
      const row = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
      return mapMenuItem(row);
    },

    createMenuItem(data) {
      const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM menu_items').get();
      const sortOrder = data.sortOrder ?? Number(maxOrderRow.maxOrder) + 1;
      const result = db
        .prepare(
          `INSERT INTO menu_items (
            name, category, description, price, unit, illustration_key,
            image_url, is_available, is_daily_special, daily_stock, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.name,
          data.category,
          data.description || '',
          Number(data.price),
          data.unit || 'plate',
          data.illustrationKey || 'roti',
          data.imageUrl || '',
          data.isAvailable ? 1 : 0,
          data.isDailySpecial ? 1 : 0,
          data.dailyStock ?? null,
          sortOrder
        );
      return this.getMenuItemById(result.lastInsertRowid);
    },

    updateMenuItem(id, patch) {
      const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
      if (!existing) return null;

      db.prepare(
        `UPDATE menu_items SET
          name = ?,
          category = ?,
          description = ?,
          price = ?,
          unit = ?,
          illustration_key = ?,
          image_url = ?,
          is_available = ?,
          is_daily_special = ?,
          daily_stock = ?,
          sort_order = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        patch.name ?? existing.name,
        patch.category ?? existing.category,
        patch.description ?? existing.description,
        patch.price !== undefined ? Number(patch.price) : existing.price,
        patch.unit ?? existing.unit,
        patch.illustrationKey ?? existing.illustration_key,
        patch.imageUrl !== undefined ? patch.imageUrl : existing.image_url,
        patch.isAvailable !== undefined ? (patch.isAvailable ? 1 : 0) : existing.is_available,
        patch.isDailySpecial !== undefined ? (patch.isDailySpecial ? 1 : 0) : existing.is_daily_special,
        patch.dailyStock !== undefined ? patch.dailyStock : existing.daily_stock,
        patch.sortOrder !== undefined ? Number(patch.sortOrder) : existing.sort_order,
        id
      );

      return this.getMenuItemById(id);
    },

    deleteMenuItem(id) {
      const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
      return result.changes > 0;
    },

    createOrder(payload) {
      const settings = this.getSettings();
      if (!settings.isShopOpen) {
        const err = new Error('Shop is currently closed for orders. Please check opening hours.');
        err.statusCode = 400;
        throw err;
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        const getMenuStmt = db.prepare('SELECT * FROM menu_items WHERE id = ?');
        const resolvedItems = [];
        let subtotal = 0;

        for (const reqItem of payload.items) {
          const menuRow = getMenuStmt.get(reqItem.menuItemId);
          if (!menuRow) {
            const err = new Error(`Menu item #${reqItem.menuItemId} does not exist.`);
            err.statusCode = 400;
            throw err;
          }
          if (!menuRow.is_available) {
            const err = new Error(`"${menuRow.name}" is currently unavailable today.`);
            err.statusCode = 400;
            throw err;
          }
          if (menuRow.daily_stock !== null && reqItem.quantity > Number(menuRow.daily_stock)) {
            const err = new Error(
              `Only ${menuRow.daily_stock} portion(s) of "${menuRow.name}" left today.`
            );
            err.statusCode = 400;
            throw err;
          }

          const unitPrice = Number(menuRow.price);
          const lineTotal = Math.round(unitPrice * reqItem.quantity * 100) / 100;
          subtotal += lineTotal;

          resolvedItems.push({
            menuItemId: menuRow.id,
            itemName: menuRow.name,
            unitPrice,
            quantity: reqItem.quantity,
            lineTotal,
            hasStockTracking: menuRow.daily_stock !== null,
          });
        }

        subtotal = Math.round(subtotal * 100) / 100;
        if (subtotal < settings.minOrderAmount) {
          const err = new Error(
            `Minimum order is ${settings.currencySymbol}${settings.minOrderAmount}. Please add ${settings.currencySymbol}${(
              settings.minOrderAmount - subtotal
            ).toFixed(0)} more.`
          );
          err.statusCode = 400;
          throw err;
        }

        const deliveryFee = Number(settings.deliveryFee || 0);
        const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;
        const orderCode = generateOrderCode();
        const liveLocationUrl = buildLiveLocationUrl(payload.latitude, payload.longitude);

        const orderResult = db
          .prepare(
            `INSERT INTO orders (
              order_code, customer_name, customer_phone, delivery_address,
              landmark, latitude, longitude, location_accuracy, live_location_url,
              notes, subtotal, delivery_fee, total_amount, status, whatsapp_sent
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1)`
          )
          .run(
            orderCode,
            payload.customerName,
            payload.customerPhone,
            payload.deliveryAddress,
            payload.landmark || '',
            payload.latitude ?? null,
            payload.longitude ?? null,
            payload.locationAccuracy ?? null,
            liveLocationUrl,
            payload.notes || '',
            subtotal,
            deliveryFee,
            totalAmount
          );

        const orderId = orderResult.lastInsertRowid;

        const insertOrderItem = db.prepare(`
          INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, line_total)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        const decrementStock = db.prepare(`
          UPDATE menu_items
          SET daily_stock = daily_stock - ?, updated_at = datetime('now')
          WHERE id = ? AND daily_stock IS NOT NULL
        `);

        for (const item of resolvedItems) {
          insertOrderItem.run(
            orderId,
            item.menuItemId,
            item.itemName,
            item.unitPrice,
            item.quantity,
            item.lineTotal
          );
          if (item.hasStockTracking) {
            decrementStock.run(item.quantity, item.menuItemId);
          }
        }

        db.exec('COMMIT');

        const createdOrder = this.getOrderById(orderId);
        const { whatsappUrl, whatsappText } = buildOrderWhatsAppUrl({
          order: createdOrder,
          settings,
        });

        return {
          order: createdOrder,
          whatsappUrl,
          whatsappText,
        };
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },

    getOrderById(id) {
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      if (!row) return null;
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').all(id);
      return mapOrder(row, items);
    },

    getOrderByCode(orderCode) {
      const row = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);
      if (!row) return null;
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').all(row.id);
      return mapOrder(row, items);
    },

    listOrders({ status, search } = {}) {
      const conditions = [];
      const params = [];

      if (status && status !== 'all' && VALID_ORDER_STATUSES.includes(status)) {
        conditions.push('status = ?');
        params.push(status);
      }

      if (search && search.trim()) {
        const term = `%${search.trim()}%`;
        conditions.push('(order_code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
        params.push(term, term, term);
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT * FROM orders ${where} ORDER BY id DESC LIMIT 200`)
        .all(...params);

      if (rows.length === 0) return [];

      const orderIds = rows.map((r) => r.id);
      const placeholders = orderIds.map(() => '?').join(',');
      const allItems = db
        .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`)
        .all(...orderIds);

      const itemsByOrder = new Map();
      for (const item of allItems) {
        if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
        itemsByOrder.get(item.order_id).push(item);
      }

      return rows.map((row) => mapOrder(row, itemsByOrder.get(row.id) || []));
    },

    updateOrderStatus(id, status) {
      if (!VALID_ORDER_STATUSES.includes(status)) {
        const err = new Error('Invalid order status.');
        err.statusCode = 400;
        throw err;
      }
      const result = db
        .prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(status, id);
      if (result.changes === 0) return null;
      return this.getOrderById(id);
    },

    listRegularCustomers() {
      return db
        .prepare(
          `SELECT
            customer_phone AS phone,
            MAX(customer_name) AS name,
            COUNT(*) AS orderCount,
            COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS totalSpent,
            MAX(delivery_address) AS lastAddress,
            MAX(landmark) AS lastLandmark,
            MAX(live_location_url) AS lastLocationUrl,
            MAX(created_at) AS lastOrderAt
          FROM orders
          GROUP BY customer_phone
          ORDER BY orderCount DESC, lastOrderAt DESC
          LIMIT 100`
        )
        .all()
        .map((row) => ({
          phone: row.phone,
          name: row.name,
          orderCount: Number(row.orderCount),
          totalSpent: Number(row.totalSpent),
          lastAddress: row.lastAddress,
          lastLandmark: row.lastLandmark,
          lastLocationUrl: row.lastLocationUrl,
          lastOrderAt: row.lastOrderAt,
        }));
    },

    getOrderStats() {
      const row = db
        .prepare(
          `SELECT
            COUNT(*) AS totalOrders,
            COALESCE(SUM(CASE WHEN date(created_at, 'localtime') = date('now', 'localtime') THEN 1 ELSE 0 END), 0) AS todayOrders,
            COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pendingOrders,
            COALESCE(SUM(CASE WHEN status IN ('confirmed', 'preparing', 'out_for_delivery') THEN 1 ELSE 0 END), 0) AS activeOrders,
            COALESCE(SUM(CASE WHEN date(created_at, 'localtime') = date('now', 'localtime') AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS todayRevenue
          FROM orders`
        )
        .get();
      return {
        totalOrders: Number(row.totalOrders),
        todayOrders: Number(row.todayOrders),
        pendingOrders: Number(row.pendingOrders),
        activeOrders: Number(row.activeOrders),
        todayRevenue: Number(row.todayRevenue),
      };
    },

    countAdminUsers() {
      return Number(db.prepare('SELECT COUNT(*) AS count FROM admin_users').get().count);
    },

    findAdminByUsername(username) {
      return db.prepare('SELECT * FROM admin_users WHERE username = ?').get(username) || null;
    },

    createAdminUser(username, passwordHash) {
      const result = db
        .prepare("INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, 'owner')")
        .run(username, passwordHash);
      return db.prepare('SELECT id, username, role, created_at FROM admin_users WHERE id = ?').get(result.lastInsertRowid);
    },

    updateAdminPassword(id, newPasswordHash) {
      db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(newPasswordHash, id);
    },
  };
}

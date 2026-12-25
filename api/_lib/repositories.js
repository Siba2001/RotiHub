import crypto from 'node:crypto';
import { buildLiveLocationUrl, buildOrderWhatsAppUrl } from '../../src/utils/whatsapp.js';
import {
  VALID_ORDER_STATUSES,
  cleanText,
  validateNumberInRange,
  validateOrderInput,
  validateSafeHttpUrl,
} from './validate.js';

function mapMenuItem(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: String(row.name),
    category: String(row.category),
    description: String(row.description || ''),
    price: Number(row.price),
    unit: String(row.unit || 'plate'),
    illustrationKey: String(row.illustration_key || 'roti'),
    imageUrl: String(row.image_url || ''),
    isAvailable: Boolean(Number(row.is_available)),
    isDailySpecial: Boolean(Number(row.is_daily_special)),
    dailyStock: row.daily_stock === null || row.daily_stock === undefined ? null : Number(row.daily_stock),
    sortOrder: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrder(row, items = []) {
  if (!row) return null;
  return {
    id: Number(row.id),
    orderCode: String(row.order_code),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    deliveryAddress: String(row.delivery_address),
    landmark: String(row.landmark || ''),
    latitude: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    longitude: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    locationAccuracy:
      row.location_accuracy === null || row.location_accuracy === undefined
        ? null
        : Number(row.location_accuracy),
    liveLocationUrl: String(row.live_location_url || ''),
    notes: String(row.notes || ''),
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    totalAmount: Number(row.total_amount),
    status: String(row.status),
    whatsappSent: Boolean(Number(row.whatsapp_sent)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((item) => ({
      id: Number(item.id),
      menuItemId: item.menu_item_id === null ? null : Number(item.menu_item_id),
      itemName: String(item.item_name),
      unitPrice: Number(item.unit_price),
      quantity: Number(item.quantity),
      lineTotal: Number(item.line_total),
    })),
  };
}

function parseUtcTimestamp(value) {
  if (!value) return null;
  const normalized = String(value).includes('T')
    ? String(value)
    : `${String(value).replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getShopDateKey(dateInput, tzOffsetMinutes) {
  const date = dateInput instanceof Date ? dateInput : parseUtcTimestamp(dateInput);
  if (!date) return '';
  const shifted = new Date(date.getTime() + tzOffsetMinutes * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function getTodayAndYesterdayShopKeys() {
  const offset = Number.parseInt(process.env.SHOP_TIMEZONE_OFFSET_MINUTES || '330', 10);
  const tzOffsetMinutes = Number.isFinite(offset) ? offset : 330;
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return {
    tzOffsetMinutes,
    todayKey: getShopDateKey(now, tzOffsetMinutes),
    yesterdayKey: getShopDateKey(yesterday, tzOffsetMinutes),
  };
}

function generateOrderCode() {
  const { todayKey } = getTodayAndYesterdayShopKeys();
  const datePart = todayKey.replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RH-${datePart}-${rand}`;
}

export function createRepositories(client) {
  return {
    async getSettings() {
      const res = await client.execute('SELECT key, value FROM settings');
      const raw = {};
      for (const row of res.rows) {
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

    async updateSettings(patch) {
      const current = await this.getSettings();
      const whatsappDigits =
        patch.whatsappNumber !== undefined
          ? String(patch.whatsappNumber).replace(/\D/g, '')
          : current.whatsappNumber;

      if (whatsappDigits.length < 10 || whatsappDigits.length > 15) {
        const err = new Error('WhatsApp number must have 10 to 15 digits including country code.');
        err.statusCode = 400;
        throw err;
      }

      const next = {
        shop_name: cleanText(patch.shopName ?? current.shopName, 80) || current.shopName,
        tagline: cleanText(patch.tagline ?? current.tagline, 140),
        whatsapp_number: whatsappDigits,
        display_phone: cleanText(patch.displayPhone ?? current.displayPhone, 20),
        currency_symbol: cleanText(patch.currencySymbol ?? current.currencySymbol, 5) || '₹',
        min_order_amount: String(
          validateNumberInRange(
            patch.minOrderAmount ?? current.minOrderAmount,
            0,
            10000,
            'Minimum order amount must be 0 or greater.'
          )
        ),
        delivery_fee: String(
          validateNumberInRange(
            patch.deliveryFee ?? current.deliveryFee,
            0,
            1000,
            'Delivery fee must be 0 or greater.'
          )
        ),
        delivery_area: cleanText(patch.deliveryArea ?? current.deliveryArea, 120),
        free_delivery_text: cleanText(patch.freeDeliveryText ?? current.freeDeliveryText, 60),
        opening_hours: cleanText(patch.openingHours ?? current.openingHours, 100),
        daily_notice: cleanText(patch.dailyNotice ?? current.dailyNotice, 240),
        is_shop_open: String(
          patch.isShopOpen !== undefined ? Boolean(patch.isShopOpen) : current.isShopOpen
        ),
      };

      await client.batch(
        Object.entries(next).map(([key, value]) => ({
          sql: `INSERT INTO settings (key, value, updated_at)
                VALUES (?, ?, datetime('now'))
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
          args: [key, value],
        })),
        'write'
      );

      return this.getSettings();
    },

    async listMenuItems() {
      const res = await client.execute('SELECT * FROM menu_items ORDER BY sort_order ASC, id ASC');
      return res.rows.map(mapMenuItem);
    },

    async getMenuItemById(id) {
      const res = await client.execute({ sql: 'SELECT * FROM menu_items WHERE id = ?', args: [id] });
      return mapMenuItem(res.rows[0]);
    },

    async createMenuItem(data) {
      const name = cleanText(data.name, 80);
      const category = cleanText(data.category, 40);
      const price = validateNumberInRange(data.price, 1, 10000, 'Price must be between 1 and 10000.');
      if (name.length < 2) {
        const err = new Error('Item name must be at least 2 characters.');
        err.statusCode = 400;
        throw err;
      }
      if (category.length < 2) {
        const err = new Error('Category is required.');
        err.statusCode = 400;
        throw err;
      }

      const imageUrl = validateSafeHttpUrl(data.imageUrl || '');
      const dailyStock =
        data.dailyStock === null || data.dailyStock === undefined || data.dailyStock === ''
          ? null
          : Math.max(0, Number.parseInt(data.dailyStock, 10));

      const maxRes = await client.execute('SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM menu_items');
      const sortOrder = data.sortOrder ?? Number(maxRes.rows[0]?.maxOrder || 0) + 1;

      const insertRes = await client.execute({
        sql: `INSERT INTO menu_items (
          name, category, description, price, unit, illustration_key,
          image_url, is_available, is_daily_special, daily_stock, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          name,
          category,
          cleanText(data.description, 240),
          price,
          cleanText(data.unit || 'plate', 25) || 'plate',
          cleanText(data.illustrationKey || 'roti', 40) || 'roti',
          imageUrl,
          data.isAvailable !== undefined ? (data.isAvailable ? 1 : 0) : 1,
          data.isDailySpecial ? 1 : 0,
          dailyStock,
          sortOrder,
        ],
      });

      return this.getMenuItemById(Number(insertRes.lastInsertRowid));
    },

    async updateMenuItem(id, patch) {
      const existing = await this.getMenuItemById(id);
      if (!existing) return null;

      const price =
        patch.price !== undefined
          ? validateNumberInRange(patch.price, 1, 10000, 'Price must be between 1 and 10000.')
          : existing.price;
      const imageUrl =
        patch.imageUrl !== undefined ? validateSafeHttpUrl(patch.imageUrl) : existing.imageUrl;
      const dailyStock =
        patch.dailyStock !== undefined
          ? patch.dailyStock === null || patch.dailyStock === ''
            ? null
            : Math.max(0, Number.parseInt(patch.dailyStock, 10))
          : existing.dailyStock;

      await client.execute({
        sql: `UPDATE menu_items SET
          name = ?, category = ?, description = ?, price = ?, unit = ?,
          illustration_key = ?, image_url = ?, is_available = ?,
          is_daily_special = ?, daily_stock = ?, sort_order = ?,
          updated_at = datetime('now')
        WHERE id = ?`,
        args: [
          patch.name !== undefined ? cleanText(patch.name, 80) : existing.name,
          patch.category !== undefined ? cleanText(patch.category, 40) : existing.category,
          patch.description !== undefined ? cleanText(patch.description, 240) : existing.description,
          price,
          patch.unit !== undefined ? cleanText(patch.unit, 25) : existing.unit,
          patch.illustrationKey !== undefined
            ? cleanText(patch.illustrationKey, 40)
            : existing.illustrationKey,
          imageUrl,
          patch.isAvailable !== undefined ? (patch.isAvailable ? 1 : 0) : existing.isAvailable ? 1 : 0,
          patch.isDailySpecial !== undefined
            ? patch.isDailySpecial
              ? 1
              : 0
            : existing.isDailySpecial
            ? 1
            : 0,
          dailyStock,
          patch.sortOrder !== undefined ? Number(patch.sortOrder) : existing.sortOrder,
          id,
        ],
      });

      return this.getMenuItemById(id);
    },

    async deleteMenuItem(id) {
      const res = await client.execute({ sql: 'DELETE FROM menu_items WHERE id = ?', args: [id] });
      return res.rowsAffected > 0;
    },

    async createOrder(rawPayload) {
      const payload = validateOrderInput(rawPayload);
      const settings = await this.getSettings();
      if (!settings.isShopOpen) {
        const err = new Error('Shop is currently closed for orders. Please check opening hours.');
        err.statusCode = 400;
        throw err;
      }

      const tx = await client.transaction('write');
      let orderId;
      try {
        const resolvedItems = [];
        let subtotal = 0;

        for (const reqItem of payload.items) {
          const menuRes = await tx.execute({
            sql: 'SELECT * FROM menu_items WHERE id = ?',
            args: [reqItem.menuItemId],
          });
          const menuRow = menuRes.rows[0];
          if (!menuRow) {
            const err = new Error(`Menu item #${reqItem.menuItemId} does not exist.`);
            err.statusCode = 400;
            throw err;
          }
          if (!Number(menuRow.is_available)) {
            const err = new Error(`"${menuRow.name}" is currently unavailable today.`);
            err.statusCode = 400;
            throw err;
          }
          if (
            menuRow.daily_stock !== null &&
            menuRow.daily_stock !== undefined &&
            reqItem.quantity > Number(menuRow.daily_stock)
          ) {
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
            menuItemId: Number(menuRow.id),
            itemName: String(menuRow.name),
            unitPrice,
            quantity: reqItem.quantity,
            lineTotal,
            hasStockTracking: menuRow.daily_stock !== null && menuRow.daily_stock !== undefined,
          });
        }

        subtotal = Math.round(subtotal * 100) / 100;
        if (subtotal < settings.minOrderAmount) {
          const err = new Error(
            `Minimum order is ${settings.currencySymbol}${settings.minOrderAmount}. Please add ${
              settings.currencySymbol
            }${(settings.minOrderAmount - subtotal).toFixed(0)} more.`
          );
          err.statusCode = 400;
          throw err;
        }

        const deliveryFee = Number(settings.deliveryFee || 0);
        const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;
        const orderCode = generateOrderCode();
        const liveLocationUrl = buildLiveLocationUrl(payload.latitude, payload.longitude);

        const orderRes = await tx.execute({
          sql: `INSERT INTO orders (
            order_code, customer_name, customer_phone, delivery_address,
            landmark, latitude, longitude, location_accuracy, live_location_url,
            notes, subtotal, delivery_fee, total_amount, status, whatsapp_sent
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1)`,
          args: [
            orderCode,
            payload.customerName,
            payload.customerPhone,
            payload.deliveryAddress,
            payload.landmark,
            payload.latitude,
            payload.longitude,
            payload.locationAccuracy,
            liveLocationUrl,
            payload.notes,
            subtotal,
            deliveryFee,
            totalAmount,
          ],
        });

        orderId = Number(orderRes.lastInsertRowid);

        for (const item of resolvedItems) {
          await tx.execute({
            sql: `INSERT INTO order_items (
              order_id, menu_item_id, item_name, unit_price, quantity, line_total
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            args: [
              orderId,
              item.menuItemId,
              item.itemName,
              item.unitPrice,
              item.quantity,
              item.lineTotal,
            ],
          });

          if (item.hasStockTracking) {
            await tx.execute({
              sql: `UPDATE menu_items
                    SET daily_stock = daily_stock - ?, updated_at = datetime('now')
                    WHERE id = ? AND daily_stock IS NOT NULL`,
              args: [item.quantity, item.menuItemId],
            });
          }
        }

        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }

      const createdOrder = await this.getOrderById(orderId);
      const { whatsappUrl, whatsappText } = buildOrderWhatsAppUrl({
        order: createdOrder,
        settings,
      });

      return { order: createdOrder, whatsappUrl, whatsappText };
    },

    async getOrderById(id) {
      const res = await client.execute({ sql: 'SELECT * FROM orders WHERE id = ?', args: [id] });
      const row = res.rows[0];
      if (!row) return null;
      const itemsRes = await client.execute({
        sql: 'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
        args: [id],
      });
      return mapOrder(row, itemsRes.rows);
    },

    async getOrderStatusByCode(orderCode) {
      const code = cleanText(orderCode, 30).toUpperCase();
      if (!/^RH-\d{8}-[A-F0-9]{4}$/.test(code)) {
        const err = new Error('Invalid order code format.');
        err.statusCode = 400;
        throw err;
      }
      const res = await client.execute({
        sql: 'SELECT * FROM orders WHERE order_code = ?',
        args: [code],
      });
      const row = res.rows[0];
      if (!row) {
        const err = new Error('Order not found. Please check your Order ID.');
        err.statusCode = 404;
        throw err;
      }
      const itemsRes = await client.execute({
        sql: 'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
        args: [row.id],
      });
      const order = mapOrder(row, itemsRes.rows);
      return {
        orderCode: order.orderCode,
        status: order.status,
        totalAmount: order.totalAmount,
        deliveryFee: order.deliveryFee,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        items: order.items.map((item) => ({
          itemName: item.itemName,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
        })),
      };
    },

    async listOrders({ status = 'all', search = '' } = {}) {
      const conditions = [];
      const args = [];

      if (status && status !== 'all' && VALID_ORDER_STATUSES.includes(status)) {
        conditions.push('status = ?');
        args.push(status);
      }
      if (search && search.trim()) {
        const term = `%${search.trim()}%`;
        conditions.push('(order_code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
        args.push(term, term, term);
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const ordersRes = await client.execute({
        sql: `SELECT * FROM orders ${where} ORDER BY id DESC LIMIT 250`,
        args,
      });

      if (ordersRes.rows.length === 0) return [];

      const orderIds = ordersRes.rows.map((r) => Number(r.id));
      const placeholders = orderIds.map(() => '?').join(',');
      const itemsRes = await client.execute({
        sql: `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
        args: orderIds,
      });

      const byOrder = new Map();
      for (const itemRow of itemsRes.rows) {
        const oid = Number(itemRow.order_id);
        if (!byOrder.has(oid)) byOrder.set(oid, []);
        byOrder.get(oid).push(itemRow);
      }

      return ordersRes.rows.map((row) => mapOrder(row, byOrder.get(Number(row.id)) || []));
    },

    async getOrderStats() {
      const orders = await this.listOrders();
      const { tzOffsetMinutes, todayKey, yesterdayKey } = getTodayAndYesterdayShopKeys();
      let todayOrders = 0;
      let pendingOrders = 0;
      let activeOrders = 0;
      let todayRevenue = 0;
      let todayDeliveries = 0;
      let yesterdayDeliveries = 0;
      let yesterdayDeliveredRevenue = 0;

      for (const order of orders) {
        const createdKey = getShopDateKey(order.createdAt, tzOffsetMinutes);
        const deliveryKey = getShopDateKey(order.updatedAt || order.createdAt, tzOffsetMinutes);

        if (createdKey === todayKey) {
          todayOrders += 1;
          if (order.status !== 'cancelled') todayRevenue += Number(order.totalAmount || 0);
        }
        if (order.status === 'pending') pendingOrders += 1;
        if (['confirmed', 'preparing', 'out_for_delivery'].includes(order.status)) {
          activeOrders += 1;
        }
        if (order.status === 'delivered') {
          if (deliveryKey === todayKey) {
            todayDeliveries += 1;
          } else if (deliveryKey === yesterdayKey) {
            yesterdayDeliveries += 1;
            yesterdayDeliveredRevenue += Number(order.totalAmount || 0);
          }
        }
      }

      return {
        totalOrders: orders.length,
        todayOrders,
        pendingOrders,
        activeOrders,
        todayRevenue: Math.round(todayRevenue * 100) / 100,
        todayDeliveries,
        yesterdayDeliveries,
        yesterdayDeliveredRevenue: Math.round(yesterdayDeliveredRevenue * 100) / 100,
      };
    },

    async updateOrderStatus(id, status) {
      if (!VALID_ORDER_STATUSES.includes(status)) {
        const err = new Error('Invalid order status.');
        err.statusCode = 400;
        throw err;
      }
      const res = await client.execute({
        sql: "UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?",
        args: [status, id],
      });
      if (res.rowsAffected === 0) return null;
      return this.getOrderById(id);
    },

    async listRegularCustomers() {
      const res = await client.execute(`
        SELECT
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
        LIMIT 100
      `);

      return res.rows.map((row) => ({
        phone: String(row.phone),
        name: String(row.name),
        orderCount: Number(row.orderCount),
        totalSpent: Number(row.totalSpent),
        lastAddress: String(row.lastAddress || ''),
        lastLandmark: String(row.lastLandmark || ''),
        lastLocationUrl: String(row.lastLocationUrl || ''),
        lastOrderAt: row.lastOrderAt,
      }));
    },

    async exportBackup() {
      const [settings, menuItems, orders] = await Promise.all([
        this.getSettings(),
        this.listMenuItems(),
        this.listOrders(),
      ]);
      return {
        exportedAt: new Date().toISOString(),
        settings,
        menuItems,
        orders,
      };
    },
  };
}

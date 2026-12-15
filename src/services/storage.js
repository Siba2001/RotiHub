import initialData from '../config/initial-data.json' with { type: 'json' };
import { buildLiveLocationUrl, buildOrderWhatsAppUrl } from '../utils/whatsapp.js';

const STORAGE_KEYS = {
  settings: 'rotihub_settings_v1',
  menu: 'rotihub_menu_v1',
  orders: 'rotihub_orders_v1',
};

export const VALID_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
  };
}

function defaultStorage() {
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return createMemoryStorage();
}

function cleanText(val, maxLen = 300) {
  return String(val || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function validateSafeHttpUrl(url) {
  const cleaned = cleanText(url, 500);
  if (!cleaned) return '';
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('Image URL must be a valid http:// or https:// URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Image URL must start with http:// or https://');
  }
  return parsed.toString();
}

function generateOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = '0123456789ABCDEF';
  let rand = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    rand = Array.from(bytes, (b) => chars[b % 16]).join('');
  } else {
    for (let i = 0; i < 4; i += 1) {
      rand += chars[Math.floor(Math.random() * 16)];
    }
  }
  return `RH-${y}${m}${d}-${rand}`;
}

export function createStoreService(storage = defaultStorage()) {
  function readJson(key, fallback) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return structuredClone(fallback);
      return JSON.parse(raw);
    } catch {
      return structuredClone(fallback);
    }
  }

  function writeJson(key, value) {
    storage.setItem(key, JSON.stringify(value));
  }

  function ensureInitialized() {
    if (!storage.getItem(STORAGE_KEYS.settings)) {
      writeJson(STORAGE_KEYS.settings, initialData.settings);
    }
    if (!storage.getItem(STORAGE_KEYS.menu)) {
      writeJson(STORAGE_KEYS.menu, initialData.menuItems);
    }
    if (!storage.getItem(STORAGE_KEYS.orders)) {
      writeJson(STORAGE_KEYS.orders, []);
    }
  }

  function getSettings() {
    ensureInitialized();
    return {
      ...initialData.settings,
      ...readJson(STORAGE_KEYS.settings, initialData.settings),
    };
  }

  function updateSettings(patch) {
    const current = getSettings();
    const whatsappDigits =
      patch.whatsappNumber !== undefined
        ? String(patch.whatsappNumber).replace(/\D/g, '')
        : current.whatsappNumber;

    if (whatsappDigits.length < 10 || whatsappDigits.length > 15) {
      throw new Error('WhatsApp number must have 10 to 15 digits including country code.');
    }

    const updated = {
      shopName: cleanText(patch.shopName ?? current.shopName, 80) || current.shopName,
      tagline: cleanText(patch.tagline ?? current.tagline, 140),
      whatsappNumber: whatsappDigits,
      displayPhone: cleanText(patch.displayPhone ?? current.displayPhone, 20),
      currencySymbol: cleanText(patch.currencySymbol ?? current.currencySymbol, 5) || '₹',
      minOrderAmount: Math.max(0, Number(patch.minOrderAmount ?? current.minOrderAmount)),
      deliveryFee: Math.max(0, Number(patch.deliveryFee ?? current.deliveryFee)),
      deliveryArea: cleanText(patch.deliveryArea ?? current.deliveryArea, 120),
      freeDeliveryText: cleanText(patch.freeDeliveryText ?? current.freeDeliveryText, 60),
      openingHours: cleanText(patch.openingHours ?? current.openingHours, 100),
      dailyNotice: cleanText(patch.dailyNotice ?? current.dailyNotice, 240),
      isShopOpen: patch.isShopOpen !== undefined ? Boolean(patch.isShopOpen) : current.isShopOpen,
    };

    writeJson(STORAGE_KEYS.settings, updated);
    return updated;
  }

  function listMenuItems() {
    ensureInitialized();
    const items = readJson(STORAGE_KEYS.menu, initialData.menuItems);
    return [...items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id);
  }

  function createMenuItem(data) {
    const items = listMenuItems();
    const name = cleanText(data.name, 80);
    const category = cleanText(data.category, 40);
    const price = Number(data.price);

    if (name.length < 2) throw new Error('Item name must be at least 2 characters.');
    if (category.length < 2) throw new Error('Category is required.');
    if (!Number.isFinite(price) || price < 1 || price > 10000) {
      throw new Error('Price must be between 1 and 10000.');
    }

    const nextId = items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
    const maxSort = items.reduce((max, item) => Math.max(max, Number(item.sortOrder) || 0), 0);

    const created = {
      id: nextId,
      name,
      category,
      description: cleanText(data.description, 240),
      price,
      unit: cleanText(data.unit || 'plate', 25) || 'plate',
      illustrationKey: cleanText(data.illustrationKey || 'roti', 40) || 'roti',
      imageUrl: validateSafeHttpUrl(data.imageUrl || ''),
      isAvailable: data.isAvailable !== undefined ? Boolean(data.isAvailable) : true,
      isDailySpecial: Boolean(data.isDailySpecial),
      dailyStock:
        data.dailyStock === null || data.dailyStock === undefined || data.dailyStock === ''
          ? null
          : Math.max(0, Number.parseInt(data.dailyStock, 10)),
      sortOrder: data.sortOrder ?? maxSort + 1,
    };

    writeJson(STORAGE_KEYS.menu, [...items, created]);
    return created;
  }

  function updateMenuItem(id, patch) {
    const items = listMenuItems();
    const index = items.findIndex((i) => Number(i.id) === Number(id));
    if (index === -1) throw new Error('Menu item not found.');

    const existing = items[index];
    const nextPrice = patch.price !== undefined ? Number(patch.price) : existing.price;
    if (!Number.isFinite(nextPrice) || nextPrice < 1 || nextPrice > 10000) {
      throw new Error('Price must be between 1 and 10000.');
    }

    const updated = {
      ...existing,
      name: patch.name !== undefined ? cleanText(patch.name, 80) : existing.name,
      category: patch.category !== undefined ? cleanText(patch.category, 40) : existing.category,
      description:
        patch.description !== undefined ? cleanText(patch.description, 240) : existing.description,
      price: nextPrice,
      unit: patch.unit !== undefined ? cleanText(patch.unit, 25) : existing.unit,
      illustrationKey:
        patch.illustrationKey !== undefined
          ? cleanText(patch.illustrationKey, 40)
          : existing.illustrationKey,
      imageUrl:
        patch.imageUrl !== undefined ? validateSafeHttpUrl(patch.imageUrl) : existing.imageUrl,
      isAvailable:
        patch.isAvailable !== undefined ? Boolean(patch.isAvailable) : existing.isAvailable,
      isDailySpecial:
        patch.isDailySpecial !== undefined
          ? Boolean(patch.isDailySpecial)
          : existing.isDailySpecial,
      dailyStock:
        patch.dailyStock !== undefined
          ? patch.dailyStock === null || patch.dailyStock === ''
            ? null
            : Math.max(0, Number.parseInt(patch.dailyStock, 10))
          : existing.dailyStock,
      sortOrder: patch.sortOrder !== undefined ? Number(patch.sortOrder) : existing.sortOrder,
    };

    const nextItems = [...items];
    nextItems[index] = updated;
    writeJson(STORAGE_KEYS.menu, nextItems);
    return updated;
  }

  function deleteMenuItem(id) {
    const items = listMenuItems();
    const filtered = items.filter((i) => Number(i.id) !== Number(id));
    if (filtered.length === items.length) throw new Error('Menu item not found.');
    writeJson(STORAGE_KEYS.menu, filtered);
    return { ok: true };
  }

  function getStorefront() {
    const settings = getSettings();
    const menuItems = listMenuItems();
    const categories = Array.from(new Set(menuItems.map((i) => i.category)));
    return { settings, categories, menuItems };
  }

  function listOrders({ status = 'all', search = '' } = {}) {
    ensureInitialized();
    const allOrders = readJson(STORAGE_KEYS.orders, []);
    const q = cleanText(search, 80).toLowerCase();

    return [...allOrders]
      .sort((a, b) => Number(b.id) - Number(a.id))
      .filter((order) => {
        if (status && status !== 'all' && order.status !== status) return false;
        if (q) {
          const hay = `${order.orderCode} ${order.customerName} ${order.customerPhone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }

  function getOrderStats() {
    const orders = listOrders();
    const todayKey = new Date().toISOString().slice(0, 10);
    let todayOrders = 0;
    let pendingOrders = 0;
    let activeOrders = 0;
    let todayRevenue = 0;

    for (const order of orders) {
      const isToday = String(order.createdAt || '').slice(0, 10) === todayKey;
      if (isToday) {
        todayOrders += 1;
        if (order.status !== 'cancelled') todayRevenue += Number(order.totalAmount || 0);
      }
      if (order.status === 'pending') pendingOrders += 1;
      if (['confirmed', 'preparing', 'out_for_delivery'].includes(order.status)) {
        activeOrders += 1;
      }
    }

    return {
      totalOrders: orders.length,
      todayOrders,
      pendingOrders,
      activeOrders,
      todayRevenue: Math.round(todayRevenue * 100) / 100,
    };
  }

  function createOrder(payload) {
    const settings = getSettings();
    if (!settings.isShopOpen) {
      throw new Error('Shop is currently closed for orders. Please check opening hours.');
    }

    const customerName = cleanText(payload.customerName, 80);
    const customerPhone = String(payload.customerPhone || '').replace(/[\s\-()]/g, '');
    const deliveryAddress = cleanText(payload.deliveryAddress, 300);

    if (customerName.length < 2) throw new Error('Please enter your name.');
    if (!/^\+?\d{10,15}$/.test(customerPhone)) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }
    if (deliveryAddress.length < 5) throw new Error('Please enter your full delivery address.');
    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      throw new Error('Please add at least one item to your order.');
    }

    const menuItems = listMenuItems();
    const resolvedItems = [];
    let subtotal = 0;

    for (const reqItem of payload.items) {
      const qty = Number.parseInt(reqItem.quantity, 10);
      if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
        throw new Error('Invalid item quantity.');
      }
      const menuItem = menuItems.find((m) => Number(m.id) === Number(reqItem.menuItemId));
      if (!menuItem) throw new Error(`Menu item #${reqItem.menuItemId} does not exist.`);
      if (!menuItem.isAvailable) {
        throw new Error(`"${menuItem.name}" is currently unavailable today.`);
      }
      if (menuItem.dailyStock !== null && qty > Number(menuItem.dailyStock)) {
        throw new Error(`Only ${menuItem.dailyStock} portion(s) of "${menuItem.name}" left today.`);
      }

      const unitPrice = Number(menuItem.price);
      const lineTotal = Math.round(unitPrice * qty * 100) / 100;
      subtotal += lineTotal;

      resolvedItems.push({
        id: resolvedItems.length + 1,
        menuItemId: menuItem.id,
        itemName: menuItem.name,
        unitPrice,
        quantity: qty,
        lineTotal,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    if (subtotal < settings.minOrderAmount) {
      throw new Error(
        `Minimum order is ${settings.currencySymbol}${settings.minOrderAmount}. Please add ${
          settings.currencySymbol
        }${(settings.minOrderAmount - subtotal).toFixed(0)} more.`
      );
    }

    const deliveryFee = Number(settings.deliveryFee || 0);
    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

    const lat = typeof payload.latitude === 'number' ? payload.latitude : null;
    const lng = typeof payload.longitude === 'number' ? payload.longitude : null;
    const liveLocationUrl = buildLiveLocationUrl(lat, lng);

    const existingOrders = readJson(STORAGE_KEYS.orders, []);
    const nextOrderId =
      existingOrders.reduce((max, o) => Math.max(max, Number(o.id) || 0), 0) + 1;
    const nowIso = new Date().toISOString();

    const order = {
      id: nextOrderId,
      orderCode: generateOrderCode(),
      customerName,
      customerPhone,
      deliveryAddress,
      landmark: cleanText(payload.landmark, 150),
      latitude: lat,
      longitude: lng,
      locationAccuracy:
        typeof payload.locationAccuracy === 'number' ? payload.locationAccuracy : null,
      liveLocationUrl,
      notes: cleanText(payload.notes, 250),
      subtotal,
      deliveryFee,
      totalAmount,
      status: 'pending',
      whatsappSent: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      items: resolvedItems,
    };

    // Decrement tracked daily stock
    const updatedMenu = menuItems.map((m) => {
      const ordered = resolvedItems.find((ri) => ri.menuItemId === m.id);
      if (ordered && m.dailyStock !== null) {
        return { ...m, dailyStock: Math.max(0, Number(m.dailyStock) - ordered.quantity) };
      }
      return m;
    });

    writeJson(STORAGE_KEYS.menu, updatedMenu);
    writeJson(STORAGE_KEYS.orders, [order, ...existingOrders]);

    const { whatsappUrl, whatsappText } = buildOrderWhatsAppUrl({ order, settings });
    return { order, whatsappUrl, whatsappText };
  }

  function getOrderStatus(orderCode) {
    const code = cleanText(orderCode, 30).toUpperCase();
    if (!/^RH-\d{8}-[A-F0-9]{4}$/.test(code)) {
      throw new Error('Invalid order code format.');
    }
    const order = listOrders().find((o) => o.orderCode === code);
    if (!order) {
      throw new Error('Order not found on this device. Please check your Order ID.');
    }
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
  }

  function updateOrderStatus(orderId, status) {
    if (!VALID_ORDER_STATUSES.includes(status)) {
      throw new Error('Invalid order status.');
    }
    const orders = readJson(STORAGE_KEYS.orders, []);
    const idx = orders.findIndex((o) => Number(o.id) === Number(orderId));
    if (idx === -1) throw new Error('Order not found.');

    const updated = {
      ...orders[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    writeJson(STORAGE_KEYS.orders, nextOrders);
    return updated;
  }

  function listRegularCustomers() {
    const orders = listOrders();
    const byPhone = new Map();

    for (const order of orders) {
      const existing = byPhone.get(order.customerPhone);
      const spent = order.status !== 'cancelled' ? Number(order.totalAmount || 0) : 0;
      if (!existing) {
        byPhone.set(order.customerPhone, {
          phone: order.customerPhone,
          name: order.customerName,
          orderCount: 1,
          totalSpent: spent,
          lastAddress: order.deliveryAddress,
          lastLandmark: order.landmark,
          lastLocationUrl: order.liveLocationUrl,
          lastOrderAt: order.createdAt,
        });
      } else {
        existing.orderCount += 1;
        existing.totalSpent += spent;
      }
    }

    return Array.from(byPhone.values()).sort((a, b) => b.orderCount - a.orderCount);
  }

  function exportBackup() {
    return {
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      menuItems: listMenuItems(),
      orders: listOrders(),
    };
  }

  function importBackup(data) {
    if (!data || typeof data !== 'object') throw new Error('Invalid backup file.');
    if (data.settings) updateSettings(data.settings);
    if (Array.isArray(data.menuItems)) writeJson(STORAGE_KEYS.menu, data.menuItems);
    if (Array.isArray(data.orders)) writeJson(STORAGE_KEYS.orders, data.orders);
    return { ok: true };
  }

  return {
    getStorefront,
    getSettings,
    updateSettings,
    listMenuItems,
    createMenuItem,
    updateMenuItem,
    deleteMenuItem,
    listOrders,
    getOrderStats,
    createOrder,
    getOrderStatus,
    updateOrderStatus,
    listRegularCustomers,
    exportBackup,
    importBackup,
  };
}

export const storeService = createStoreService();

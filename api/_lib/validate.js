export const VALID_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export function cleanText(val, maxLen = 300) {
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
    const err = new Error('Image URL must be a valid http:// or https:// URL.');
    err.statusCode = 400;
    throw err;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('Image URL must start with http:// or https://');
    err.statusCode = 400;
    throw err;
  }
  return parsed.toString();
}

export function validateNumberInRange(value, min, max, message) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    const err = new Error(message);
    err.statusCode = 400;
    throw err;
  }
  return num;
}

export function validateOrderInput(payload) {
  if (!payload || typeof payload !== 'object') {
    const err = new Error('Invalid order payload.');
    err.statusCode = 400;
    throw err;
  }

  const customerName = cleanText(payload.customerName, 80);
  const customerPhone = String(payload.customerPhone || '').replace(/[\s\-()]/g, '');
  const deliveryAddress = cleanText(payload.deliveryAddress, 300);
  const landmark = cleanText(payload.landmark, 150);
  const notes = cleanText(payload.notes, 250);

  if (customerName.length < 2) {
    const err = new Error('Please enter your name.');
    err.statusCode = 400;
    throw err;
  }
  if (!/^\+?\d{10,15}$/.test(customerPhone)) {
    const err = new Error('Please enter a valid 10-digit mobile number.');
    err.statusCode = 400;
    throw err;
  }
  if (deliveryAddress.length < 5) {
    const err = new Error('Please enter your full delivery address.');
    err.statusCode = 400;
    throw err;
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0 || payload.items.length > 30) {
    const err = new Error('Please add at least one item to your order.');
    err.statusCode = 400;
    throw err;
  }

  const items = payload.items.map((entry) => {
    const menuItemId = Number.parseInt(entry?.menuItemId, 10);
    const quantity = Number.parseInt(entry?.quantity, 10);
    if (!Number.isFinite(menuItemId) || menuItemId <= 0 || !Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
      const err = new Error('Invalid item or quantity in order.');
      err.statusCode = 400;
      throw err;
    }
    return { menuItemId, quantity };
  });

  let latitude = null;
  let longitude = null;
  if (payload.latitude !== null && payload.latitude !== undefined && payload.longitude !== null && payload.longitude !== undefined) {
    latitude = validateNumberInRange(payload.latitude, -90, 90, 'Invalid GPS latitude.');
    longitude = validateNumberInRange(payload.longitude, -180, 180, 'Invalid GPS longitude.');
  }

  let locationAccuracy = null;
  if (payload.locationAccuracy !== null && payload.locationAccuracy !== undefined) {
    locationAccuracy = validateNumberInRange(payload.locationAccuracy, 0, 100000, 'Invalid GPS accuracy.');
  }

  return {
    customerName,
    customerPhone,
    deliveryAddress,
    landmark,
    notes,
    latitude,
    longitude,
    locationAccuracy,
    items,
  };
}

export function sanitizeWhatsAppText(value) {
  if (!value) return '';
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function buildLiveLocationUrl(latitude, longitude) {
  if (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  ) {
    return `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  }
  return '';
}

export function buildOrderWhatsAppUrl({ order, settings }) {
  const currency = settings.currencySymbol || '₹';
  const itemLines = order.items.map(
    (item, idx) =>
      `${idx + 1}. ${sanitizeWhatsAppText(item.itemName)} x ${item.quantity} = ${currency}${item.lineTotal}`
  );

  const deliveryDisplay =
    order.deliveryFee === 0 ? settings.freeDeliveryText || 'FREE' : `${currency}${order.deliveryFee}`;

  const lines = [
    `*NEW ORDER — ${sanitizeWhatsAppText(settings.shopName)}*`,
    `Order ID: *${order.orderCode}*`,
    `------------------------`,
    `*Selected Items:*`,
    ...itemLines,
    `------------------------`,
    `Subtotal: ${currency}${order.subtotal}`,
    `Delivery: ${deliveryDisplay}`,
    `*Total Payable: ${currency}${order.totalAmount}*`,
    `------------------------`,
    `*Customer Details:*`,
    `Name: ${sanitizeWhatsAppText(order.customerName)}`,
    `Phone: ${sanitizeWhatsAppText(order.customerPhone)}`,
    `Address: ${sanitizeWhatsAppText(order.deliveryAddress)}`,
  ];

  if (order.landmark) {
    lines.push(`Landmark: ${sanitizeWhatsAppText(order.landmark)}`);
  }

  if (order.liveLocationUrl) {
    lines.push(`Live Delivery Location: ${order.liveLocationUrl}`);
    if (order.locationAccuracy) {
      lines.push(`(GPS Accuracy: ~${Math.round(order.locationAccuracy)}m)`);
    }
  } else {
    lines.push(`Live Location: Not shared (please call customer for directions)`);
  }

  if (order.notes) {
    lines.push(`Note: ${sanitizeWhatsAppText(order.notes)}`);
  }

  lines.push(`------------------------`);
  lines.push(`Please confirm my order and delivery time. Thank you!`);

  const whatsappText = lines.join('\n');
  const cleanPhone = String(settings.whatsappNumber || '').replace(/\D/g, '');
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(whatsappText)}`
    : `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  return { whatsappUrl, whatsappText };
}

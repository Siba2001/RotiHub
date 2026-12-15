export function formatMoney(amount, currencySymbol = '₹') {
  const num = Number(amount || 0);
  return `${currencySymbol}${Number.isInteger(num) ? num : num.toFixed(2)}`;
}

export function formatOrderStatus(status) {
  const labels = {
    pending: 'Pending Confirmation',
    confirmed: 'Confirmed',
    preparing: 'Preparing Fresh',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return labels[status] || status;
}

export function formatDateTime(isoOrSqliteDate) {
  if (!isoOrSqliteDate) return '';
  const normalized = isoOrSqliteDate.includes('T')
    ? isoOrSqliteDate
    : `${isoOrSqliteDate.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoOrSqliteDate;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildCustomerWhatsAppLink(phone, message = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return message
    ? `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${withCountry}`;
}

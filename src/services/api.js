async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  }

  if (!response.ok) {
    const message = payload?.error || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export const api = {
  // Public storefront
  getStorefront() {
    return request('/api/storefront');
  },
  submitOrder(orderPayload) {
    return request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderPayload),
    });
  },
  getOrderStatus(orderCode) {
    return request(`/api/orders/${encodeURIComponent(orderCode)}/status`);
  },

  // Admin authentication
  getAdminAuthStatus() {
    return request('/api/admin/auth/status');
  },
  setupAdmin(credentials) {
    return request('/api/admin/auth/setup', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },
  loginAdmin(credentials) {
    return request('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },
  logoutAdmin() {
    return request('/api/admin/auth/logout', { method: 'POST' });
  },
  changeAdminPassword(data) {
    return request('/api/admin/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Admin operations
  getAdminOrders(params = {}) {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    const qs = query.toString();
    return request(`/api/admin/orders${qs ? `?${qs}` : ''}`);
  },
  updateOrderStatus(orderId, status) {
    return request(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  getAdminMenu() {
    return request('/api/admin/menu');
  },
  createMenuItem(item) {
    return request('/api/admin/menu', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },
  updateMenuItem(id, patch) {
    return request(`/api/admin/menu/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  deleteMenuItem(id) {
    return request(`/api/admin/menu/${id}`, {
      method: 'DELETE',
    });
  },
  getRegularCustomers() {
    return request('/api/admin/customers');
  },
  getSettings() {
    return request('/api/admin/settings');
  },
  updateSettings(settings) {
    return request('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },
};

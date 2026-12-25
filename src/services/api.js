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
  // Public storefront (Turso Cloud SQLite via Vercel Serverless /api)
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
    return request(`/api/orders?code=${encodeURIComponent(orderCode)}`);
  },

  // Admin authentication (/api/auth using .env / Vercel Env Vars)
  getAdminAuthStatus() {
    return request('/api/auth', { method: 'GET' });
  },
  loginAdmin(credentials) {
    return request('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', ...credentials }),
    });
  },
  logoutAdmin() {
    return request('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'logout' }),
    });
  },

  // Admin operations (/api/admin protected by HttpOnly cookie)
  getAdminDashboard(params = {}) {
    const query = new URLSearchParams({ resource: 'dashboard' });
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    return request(`/api/admin?${query.toString()}`);
  },
  getAdminOrders(params = {}) {
    const query = new URLSearchParams({ resource: 'orders' });
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    return request(`/api/admin?${query.toString()}`);
  },
  updateOrderStatus(orderId, status) {
    return request('/api/admin', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'order_status', id: orderId, status }),
    });
  },
  getAdminMenu() {
    return request('/api/admin?resource=menu');
  },
  createMenuItem(item) {
    return request('/api/admin', {
      method: 'POST',
      body: JSON.stringify({ resource: 'menu', ...item }),
    });
  },
  updateMenuItem(id, patch) {
    return request('/api/admin', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'menu', id, ...patch }),
    });
  },
  deleteMenuItem(id) {
    return request(`/api/admin?resource=menu&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  getRegularCustomers() {
    return request('/api/admin?resource=customers');
  },
  getSettings() {
    return request('/api/admin?resource=settings');
  },
  updateSettings(settings) {
    return request('/api/admin', {
      method: 'PUT',
      body: JSON.stringify({ resource: 'settings', ...settings }),
    });
  },
  exportBackup() {
    return request('/api/admin?resource=backup');
  },
};

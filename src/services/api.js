import { storeService } from './storage';

async function authRequest(url, options = {}) {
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
    throw error;
  }

  return payload;
}

export const api = {
  // Public storefront (client-side store, zero database)
  async getStorefront() {
    return storeService.getStorefront();
  },
  async submitOrder(orderPayload) {
    return storeService.createOrder(orderPayload);
  },
  async getOrderStatus(orderCode) {
    return storeService.getOrderStatus(orderCode);
  },

  // Admin authentication (Vercel Serverless /api/auth using .env credentials)
  getAdminAuthStatus() {
    return authRequest('/api/auth', { method: 'GET' });
  },
  loginAdmin(credentials) {
    return authRequest('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', ...credentials }),
    });
  },
  logoutAdmin() {
    return authRequest('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'logout' }),
    });
  },

  // Admin operations
  async getAdminOrders(params = {}) {
    return {
      orders: storeService.listOrders(params),
      stats: storeService.getOrderStats(),
    };
  },
  async updateOrderStatus(orderId, status) {
    return { order: storeService.updateOrderStatus(orderId, status) };
  },
  async getAdminMenu() {
    return { menuItems: storeService.listMenuItems() };
  },
  async createMenuItem(item) {
    return { item: storeService.createMenuItem(item) };
  },
  async updateMenuItem(id, patch) {
    return { item: storeService.updateMenuItem(id, patch) };
  },
  async deleteMenuItem(id) {
    return storeService.deleteMenuItem(id);
  },
  async getRegularCustomers() {
    return { customers: storeService.listRegularCustomers() };
  },
  async getSettings() {
    return { settings: storeService.getSettings() };
  },
  async updateSettings(settings) {
    return { settings: storeService.updateSettings(settings) };
  },
  exportBackup() {
    return storeService.exportBackup();
  },
  importBackup(data) {
    return storeService.importBackup(data);
  },
};

import { getAdminSession, readJsonBody, sendJson } from './_lib/auth.js';
import { getDb } from './_lib/db.js';
import { createRepositories } from './_lib/repositories.js';

export default async function handler(req, res) {
  const session = getAdminSession(req);
  if (!session) {
    return sendJson(res, 401, { error: 'Authentication required. Please sign in.' });
  }

  try {
    const client = await getDb();
    const repos = createRepositories(client);
    const url = new URL(req.url, 'http://localhost');
    const queryResource = url.searchParams.get('resource') || 'dashboard';

    if (req.method === 'GET') {
      if (queryResource === 'orders') {
        const status = url.searchParams.get('status') || 'all';
        const search = url.searchParams.get('search') || '';
        const [orders, stats] = await Promise.all([
          repos.listOrders({ status, search }),
          repos.getOrderStats(),
        ]);
        return sendJson(res, 200, { orders, stats });
      }

      if (queryResource === 'menu') {
        const menuItems = await repos.listMenuItems();
        return sendJson(res, 200, { menuItems });
      }

      if (queryResource === 'customers') {
        const customers = await repos.listRegularCustomers();
        return sendJson(res, 200, { customers });
      }

      if (queryResource === 'settings') {
        const settings = await repos.getSettings();
        return sendJson(res, 200, { settings });
      }

      if (queryResource === 'backup') {
        const backup = await repos.exportBackup();
        return sendJson(res, 200, backup);
      }

      const [orders, stats, menuItems, customers, settings] = await Promise.all([
        repos.listOrders({
          status: url.searchParams.get('status') || 'all',
          search: url.searchParams.get('search') || '',
        }),
        repos.getOrderStats(),
        repos.listMenuItems(),
        repos.listRegularCustomers(),
        repos.getSettings(),
      ]);
      return sendJson(res, 200, { orders, stats, menuItems, customers, settings });
    }

    if (req.method === 'DELETE') {
      const id = Number.parseInt(url.searchParams.get('id') || '', 10);
      if (!Number.isFinite(id) || id <= 0) {
        return sendJson(res, 400, { error: 'Invalid menu item ID.' });
      }
      const deleted = await repos.deleteMenuItem(id);
      if (!deleted) return sendJson(res, 404, { error: 'Menu item not found.' });
      return sendJson(res, 200, { ok: true });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON request body.' });
    }

    const resource = body.resource || queryResource;

    if (req.method === 'POST' && resource === 'menu') {
      const item = await repos.createMenuItem(body);
      return sendJson(res, 201, { item });
    }

    if (req.method === 'PATCH' && resource === 'menu') {
      const id = Number.parseInt(body.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return sendJson(res, 400, { error: 'Invalid menu item ID.' });
      }
      const item = await repos.updateMenuItem(id, body);
      if (!item) return sendJson(res, 404, { error: 'Menu item not found.' });
      return sendJson(res, 200, { item });
    }

    if (req.method === 'PATCH' && resource === 'order_status') {
      const id = Number.parseInt(body.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return sendJson(res, 400, { error: 'Invalid order ID.' });
      }
      const order = await repos.updateOrderStatus(id, body.status);
      if (!order) return sendJson(res, 404, { error: 'Order not found.' });
      return sendJson(res, 200, { order });
    }

    if (req.method === 'PUT' && resource === 'settings') {
      const settings = await repos.updateSettings(body);
      return sendJson(res, 200, { settings });
    }

    return sendJson(res, 400, { error: 'Unsupported admin operation.' });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendJson(res, status, { error: err.message || 'Admin request failed.' });
  }
}

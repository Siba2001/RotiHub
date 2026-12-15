import express from 'express';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getCookieOptions,
  hashPassword,
  requireAdmin,
  verifyPassword,
  verifySessionToken,
} from '../middleware/auth.js';
import {
  adminCredentialsSchema,
  changePasswordSchema,
  menuItemCreateSchema,
  menuItemUpdateSchema,
  orderStatusSchema,
  parseBody,
  settingsUpdateSchema,
} from '../middleware/validate.js';

export function createAdminRouter({ repos, config, authLimiter }) {
  const router = express.Router();
  const guard = requireAdmin(config);

  // Auth status & initial setup check
  router.get('/auth/status', (req, res) => {
    const needsSetup = repos.countAdminUsers() === 0;
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const session = verifySessionToken(token, config.sessionSecret);
    res.json({
      needsSetup,
      authenticated: Boolean(session),
      user: session ? { username: session.usr, role: session.role } : null,
    });
  });

  // First-time secure owner account creation (only works when 0 admins exist)
  router.post('/auth/setup', authLimiter, (req, res) => {
    if (repos.countAdminUsers() > 0) {
      return res.status(403).json({ error: 'Admin account already configured. Please sign in.' });
    }
    const data = parseBody(adminCredentialsSchema, req, res);
    if (!data) return;

    const passwordHash = hashPassword(data.password);
    const user = repos.createAdminUser(data.username, passwordHash);
    const token = createSessionToken(user, config.sessionSecret);
    res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(config));
    return res.status(201).json({
      authenticated: true,
      user: { username: user.username, role: user.role },
    });
  });

  router.post('/auth/login', authLimiter, (req, res) => {
    const data = parseBody(adminCredentialsSchema, req, res);
    if (!data) return;

    const user = repos.findAdminByUsername(data.username);
    if (!user || !verifyPassword(data.password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = createSessionToken(user, config.sessionSecret);
    res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(config));
    return res.json({
      authenticated: true,
      user: { username: user.username, role: user.role },
    });
  });

  router.post('/auth/logout', (req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      path: '/',
    });
    res.json({ ok: true });
  });

  // Protected routes below
  router.use(guard);

  router.post('/auth/change-password', (req, res) => {
    const data = parseBody(changePasswordSchema, req, res);
    if (!data) return;

    const user = repos.findAdminByUsername(req.admin.usr);
    if (!user || !verifyPassword(data.currentPassword, user.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    repos.updateAdminPassword(user.id, hashPassword(data.newPassword));
    return res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // Dashboard overview + orders
  router.get('/orders', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const orders = repos.listOrders({ status, search });
    const stats = repos.getOrderStats();
    res.json({ orders, stats });
  });

  router.patch('/orders/:id/status', (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }
      const data = parseBody(orderStatusSchema, req, res);
      if (!data) return;

      const updated = repos.updateOrderStatus(id, data.status);
      if (!updated) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      return res.json({ order: updated });
    } catch (err) {
      return next(err);
    }
  });

  // Daily menu items management
  router.get('/menu', (_req, res) => {
    const menuItems = repos.listMenuItems({ onlyAvailable: false });
    res.json({ menuItems });
  });

  router.post('/menu', (req, res) => {
    const data = parseBody(menuItemCreateSchema, req, res);
    if (!data) return;

    const item = repos.createMenuItem(data);
    return res.status(201).json({ item });
  });

  router.patch('/menu/:id', (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid menu item ID.' });
    }
    const data = parseBody(menuItemUpdateSchema, req, res);
    if (!data) return;

    const updated = repos.updateMenuItem(id, data);
    if (!updated) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }
    return res.json({ item: updated });
  });

  router.delete('/menu/:id', (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid menu item ID.' });
    }
    const deleted = repos.deleteMenuItem(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }
    return res.json({ ok: true });
  });

  // Regular customers summary
  router.get('/customers', (_req, res) => {
    const customers = repos.listRegularCustomers();
    res.json({ customers });
  });

  // Shop settings management (non-hardcoded configuration)
  router.get('/settings', (_req, res) => {
    res.json({ settings: repos.getSettings() });
  });

  router.put('/settings', (req, res) => {
    const data = parseBody(settingsUpdateSchema, req, res);
    if (!data) return;
    const settings = repos.updateSettings(data);
    return res.json({ settings });
  });

  return router;
}

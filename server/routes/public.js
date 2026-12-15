import express from 'express';
import { createOrderSchema, parseBody } from '../middleware/validate.js';

export function createPublicRouter({ repos, orderLimiter }) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  router.get('/storefront', (_req, res) => {
    const settings = repos.getSettings();
    const menuItems = repos.listMenuItems({ onlyAvailable: false });
    const categories = Array.from(new Set(menuItems.map((item) => item.category)));
    res.json({
      settings,
      categories,
      menuItems,
    });
  });

  router.post('/orders', orderLimiter, (req, res, next) => {
    try {
      const data = parseBody(createOrderSchema, req, res);
      if (!data) return;

      const result = repos.createOrder(data);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders/:orderCode/status', (req, res) => {
    const code = String(req.params.orderCode || '').trim().toUpperCase();
    if (!/^RH-\d{8}-[A-F0-9]{4}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid order code format.' });
    }
    const order = repos.getOrderByCode(code);
    if (!order) {
      return res.status(404).json({ error: 'Order not found. Please check your Order ID.' });
    }

    // Return only non-sensitive tracking fields to public tracker
    return res.json({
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
    });
  });

  return router;
}

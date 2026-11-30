import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { OrderStatus, transitionOrderStatus } from './orderStateMachine.js';

export const ordersRouter = Router();
ordersRouter.use(authenticate);

const updateStatusSchema = z.object({
  status: z.enum([
    'PROCESSING',
    'PARTIALLY_SHIPPED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]),
  reason: z.string().max(300).optional(),
});

// Customer: list own orders (strict customer privacy)
ordersRouter.get('/', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, order_number, status, subtotal_cents, discount_cents, shipping_cents,
              tax_cents, total_cents, currency, created_at
       FROM orders
       WHERE customer_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user!.userId]
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Customer / Support / Admin: order detail
ordersRouter.get('/:id', async (req, res, next) => {
  try {
    const isPrivileged = req.user!.roles.some((r) =>
      ['admin', 'support_agent', 'warehouse_operator'].includes(r)
    );
    const orderRes = await query(
      `SELECT * FROM orders WHERE id = $1`,
      [req.params.id]
    );
    const order = orderRes.rows[0];
    if (!order) throw new NotFoundError('Order not found');

    if (!isPrivileged && order.customer_id !== req.user!.userId) {
      throw new ForbiddenError('You do not have access to this order');
    }

    const itemsRes = await query(`SELECT * FROM order_items WHERE order_id = $1`, [order.id]);
    const shipmentsRes = await query(`SELECT * FROM shipments WHERE order_id = $1`, [order.id]);
    const historyRes = await query(
      `SELECT from_status, to_status, reason, created_at FROM order_status_history WHERE order_id = $1 ORDER BY created_at ASC`,
      [order.id]
    );

    res.status(200).json({
      success: true,
      data: {
        ...order,
        items: itemsRes.rows,
        shipments: shipmentsRes.rows,
        history: historyRes.rows,
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

// Seller: list only their own order items
ordersRouter.get('/seller/items', requireRoles('seller'), async (req, res, next) => {
  try {
    const sellerId = req.user!.sellerId;
    if (!sellerId) throw new ForbiddenError('Seller account required');

    const rows = await query(
      `SELECT oi.*, o.order_number, o.status AS order_status, o.created_at
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = $1
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [sellerId]
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Warehouse / Admin: transition order status explicitly
ordersRouter.patch(
  '/:id/status',
  requireRoles('warehouse_operator', 'admin', 'support_agent'),
  async (req, res, next) => {
    try {
      const input = updateStatusSchema.parse(req.body);
      await withTransaction(async (client) => {
        await transitionOrderStatus(
          client,
          String(req.params.id),
          input.status as OrderStatus,
          req.user!.userId,
          input.reason
        );
      });
      res.status(200).json({ success: true, data: { status: input.status }, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

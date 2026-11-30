import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { NotFoundError } from '../../utils/errors.js';
import {
  expireStaleReservations,
  receiveOrAdjustStock,
  releaseReservationsForOrder,
} from './inventory.service.js';

export const warehouseRouter = Router();

warehouseRouter.use(authenticate, requireRoles('warehouse_operator', 'admin'));

const stockMovementSchema = z.object({
  variantId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  qtyDelta: z.number().int().refine((n) => n !== 0, 'qtyDelta must be non-zero'),
  idempotencyKey: z.string().min(4).max(200),
  note: z.string().max(500).optional(),
});

warehouseRouter.get('/warehouses', async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM warehouses ORDER BY name ASC`);
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

warehouseRouter.get('/inventory', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT i.id, i.on_hand_qty, i.reserved_qty, (i.on_hand_qty - i.reserved_qty) AS available_qty,
              pv.id AS variant_id, pv.sku, pv.title AS variant_title,
              p.title AS product_title, w.code AS warehouse_code, w.name AS warehouse_name
       FROM inventory i
       JOIN product_variants pv ON pv.id = i.variant_id
       JOIN products p ON p.id = pv.product_id
       JOIN warehouses w ON w.id = i.warehouse_id
       ORDER BY p.title ASC, pv.sku ASC`
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

warehouseRouter.post('/inventory/receive', async (req, res, next) => {
  try {
    const input = stockMovementSchema.parse(req.body);
    const result = await receiveOrAdjustStock({
      ...input,
      movementType: 'RECEIVE',
      actorUserId: req.user!.userId,
    });
    res.status(200).json({ success: true, data: result, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

warehouseRouter.post('/inventory/adjust', async (req, res, next) => {
  try {
    const input = stockMovementSchema.parse(req.body);
    const result = await receiveOrAdjustStock({
      ...input,
      movementType: 'ADJUST',
      actorUserId: req.user!.userId,
    });
    res.status(200).json({ success: true, data: result, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

warehouseRouter.get('/reservations', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT sr.*, o.order_number, pv.sku
       FROM stock_reservations sr
       JOIN orders o ON o.id = sr.order_id
       JOIN inventory i ON i.id = sr.inventory_id
       JOIN product_variants pv ON pv.id = i.variant_id
       ORDER BY sr.created_at DESC
       LIMIT 100`
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

warehouseRouter.post('/reservations/:orderId/release', async (req, res, next) => {
  try {
    await withTransaction(async (client) => {
      const orderRes = await client.query(`SELECT id FROM orders WHERE id = $1`, [req.params.orderId]);
      if (!orderRes.rows[0]) throw new NotFoundError('Order not found');
      await releaseReservationsForOrder(client, req.params.orderId, 'RELEASED', req.user!.userId);
    });
    res.status(200).json({ success: true, data: { released: true }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

warehouseRouter.post('/reservations/expire-sweep', async (req, res, next) => {
  try {
    const expiredOrdersCount = await expireStaleReservations();
    res.status(200).json({ success: true, data: { expiredOrdersCount }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

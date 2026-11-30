import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { transitionOrderStatus } from '../orders/orderStateMachine.js';

export const returnsRouter = Router();
export const supportRouter = Router();

returnsRouter.use(authenticate);
supportRouter.use(authenticate, requireRoles('support_agent', 'admin'));

const createReturnSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().min(5).max(1000),
});

const createDisputeSchema = z.object({
  orderId: z.string().uuid(),
  subject: z.string().min(3).max(200),
  description: z.string().min(10).max(2000),
});

const reviewReturnSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'RECEIVED']),
});

const createRefundSchema = z.object({
  orderId: z.string().uuid(),
  returnId: z.string().uuid().optional(),
  amountCents: z.number().int().positive(),
  idempotencyKey: z.string().min(8).max(200).optional(),
});

// Customer: request a return
returnsRouter.post('/returns', async (req, res, next) => {
  try {
    const input = createReturnSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const orderRes = await client.query<{ id: string; customer_id: string; status: string }>(
        `SELECT id, customer_id, status FROM orders WHERE id = $1 FOR UPDATE`,
        [input.orderId]
      );
      const order = orderRes.rows[0];
      if (!order) throw new NotFoundError('Order not found');
      if (order.customer_id !== req.user!.userId) {
        throw new ForbiddenError('Cannot request return for another customer order');
      }
      if (!['SHIPPED', 'DELIVERED'].includes(order.status)) {
        throw new ConflictError(`Cannot request return when order is ${order.status}`);
      }

      const ret = await client.query(
        `INSERT INTO returns (order_id, customer_id, reason) VALUES ($1, $2, $3) RETURNING *`,
        [order.id, req.user!.userId, input.reason]
      );
      await transitionOrderStatus(client, order.id, 'RETURN_REQUESTED', req.user!.userId, input.reason);
      return ret.rows[0];
    });
    res.status(201).json({ success: true, data: result, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Customer: open a dispute
returnsRouter.post('/disputes', async (req, res, next) => {
  try {
    const input = createDisputeSchema.parse(req.body);
    const orderRes = await query<{ id: string; customer_id: string }>(
      `SELECT id, customer_id FROM orders WHERE id = $1`,
      [input.orderId]
    );
    const order = orderRes.rows[0];
    if (!order) throw new NotFoundError('Order not found');
    if (order.customer_id !== req.user!.userId) {
      throw new ForbiddenError('Cannot open dispute for another customer order');
    }

    const disp = await query(
      `INSERT INTO disputes (order_id, customer_id, subject, description)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [order.id, req.user!.userId, input.subject, input.description]
    );
    res.status(201).json({ success: true, data: disp.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Support: list returns & disputes
supportRouter.get('/returns', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT r.*, o.order_number, u.email AS customer_email
       FROM returns r
       JOIN orders o ON o.id = r.order_id
       JOIN users u ON u.id = r.customer_id
       ORDER BY r.created_at DESC`
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

supportRouter.patch('/returns/:id', async (req, res, next) => {
  try {
    const { status } = reviewReturnSchema.parse(req.body);
    const updated = await query(
      `UPDATE returns SET status = $1, reviewed_by = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
      [status, req.user!.userId, req.params.id]
    );
    if (!updated.rows[0]) throw new NotFoundError('Return request not found');
    res.status(200).json({ success: true, data: updated.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Support: idempotent refund (prevents duplicate refunds)
supportRouter.post('/refunds', async (req, res, next) => {
  try {
    const input = createRefundSchema.parse(req.body);
    const idempotencyKey = req.header('idempotency-key') || input.idempotencyKey;
    if (!idempotencyKey) {
      throw new BadRequestError('Idempotency-Key header or idempotencyKey is required for refunds');
    }

    const result = await withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT * FROM refunds WHERE idempotency_key = $1`,
        [idempotencyKey]
      );
      if (existing.rows[0]) {
        return { deduplicated: true, refund: existing.rows[0] };
      }

      const payRes = await client.query<{ id: string; amount_cents: string; status: string }>(
        `SELECT id, amount_cents, status FROM payments WHERE order_id = $1 FOR UPDATE`,
        [input.orderId]
      );
      const payment = payRes.rows[0];
      if (!payment || payment.status !== 'CAPTURED') {
        throw new ConflictError('Only captured payments can be refunded', 'PAYMENT_NOT_REFUNDABLE');
      }

      const refundedSoFar = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM refunds WHERE payment_id = $1 AND status = 'SUCCEEDED'`,
        [payment.id]
      );
      const alreadyRefunded = Number(refundedSoFar.rows[0].total);
      if (alreadyRefunded + input.amountCents > Number(payment.amount_cents)) {
        throw new ConflictError('Refund amount exceeds remaining captured payment', 'REFUND_EXCEEDS_PAYMENT');
      }

      const providerRefundId = `re_sandbox_${Date.now().toString(36)}`;
      const refundRes = await client.query(
        `INSERT INTO refunds (return_id, order_id, payment_id, amount_cents, status, provider_refund_id, idempotency_key)
         VALUES ($1, $2, $3, $4, 'SUCCEEDED', $5, $6)
         RETURNING *`,
        [input.returnId ?? null, input.orderId, payment.id, input.amountCents, providerRefundId, idempotencyKey]
      );

      if (alreadyRefunded + input.amountCents === Number(payment.amount_cents)) {
        await client.query(`UPDATE payments SET status = 'REFUNDED', updated_at = NOW() WHERE id = $1`, [payment.id]);
        await transitionOrderStatus(client, input.orderId, 'REFUNDED', req.user!.userId, 'Full refund issued');
      }

      if (input.returnId) {
        await client.query(`UPDATE returns SET status = 'REFUNDED', updated_at = NOW() WHERE id = $1`, [
          input.returnId,
        ]);
      }

      return { deduplicated: false, refund: refundRes.rows[0] };
    });

    res.status(result.deduplicated ? 200 : 201).json({
      success: true,
      data: result,
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

supportRouter.get('/disputes', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT d.*, o.order_number, u.email AS customer_email
       FROM disputes d
       JOIN orders o ON o.id = d.order_id
       JOIN users u ON u.id = d.customer_id
       ORDER BY d.created_at DESC`
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

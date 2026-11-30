import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { query, withTransaction } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../../utils/errors.js';
import { commitReservationsForOrder, releaseReservationsForOrder } from '../inventory/inventory.service.js';
import { transitionOrderStatus } from '../orders/orderStateMachine.js';

export const paymentsRouter = Router();
export const webhooksRouter = Router();

const intentSchema = z.object({
  orderId: z.string().uuid(),
});

const paymentWebhookSchema = z.object({
  eventId: z.string().min(4).max(200),
  eventType: z.enum(['payment.succeeded', 'payment.failed']),
  providerIntentId: z.string().min(4).max(200),
  orderId: z.string().uuid(),
  amountCents: z.number().int().nonnegative(),
});

export function signWebhookPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function verifyWebhookSignature(rawBody: string, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

// Customer: create/fetch sandbox payment intent
paymentsRouter.post('/intent', authenticate, async (req, res, next) => {
  try {
    const { orderId } = intentSchema.parse(req.body);
    const orderRes = await query<{ id: string; customer_id: string; total_cents: string; status: string }>(
      `SELECT id, customer_id, total_cents, status FROM orders WHERE id = $1`,
      [orderId]
    );
    const order = orderRes.rows[0];
    if (!order) throw new NotFoundError('Order not found');
    if (order.customer_id !== req.user!.userId) {
      throw new ForbiddenError('Cannot initiate payment for another user order');
    }

    const intentId = `pi_sandbox_${order.id.replace(/-/g, '').slice(0, 16)}`;
    const payRes = await query(
      `UPDATE payments
       SET provider_intent_id = COALESCE(provider_intent_id, $1), updated_at = NOW()
       WHERE order_id = $2
       RETURNING id, order_id, provider, provider_intent_id, amount_cents, currency, status`,
      [intentId, order.id]
    );

    res.status(200).json({ success: true, data: payRes.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Sandbox Payment Webhook (HMAC verified + idempotent event deduplication)
webhooksRouter.post('/payments', async (req, res, next) => {
  try {
    const signature = req.header('x-webhook-signature');
    const rawBody = JSON.stringify(req.body);
    if (!verifyWebhookSignature(rawBody, signature, env.PAYMENT_WEBHOOK_SECRET)) {
      throw new UnauthorizedError('Invalid payment webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = paymentWebhookSchema.parse(req.body);

    const outcome = await withTransaction(async (client) => {
      // 1. Deduplicate webhook event
      const insertEvent = await client.query<{ id: string }>(
        `INSERT INTO payment_events (provider, provider_event_id, event_type, payload)
         VALUES ('sandbox_pay', $1, $2, $3)
         ON CONFLICT (provider, provider_event_id) DO NOTHING
         RETURNING id`,
        [event.eventId, event.eventType, JSON.stringify(event)]
      );

      if (insertEvent.rows.length === 0) {
        return { deduplicated: true, status: 'ALREADY_PROCESSED' };
      }

      const payRes = await client.query<{ id: string; status: string }>(
        `SELECT id, status FROM payments WHERE order_id = $1 FOR UPDATE`,
        [event.orderId]
      );
      const payment = payRes.rows[0];
      if (!payment) {
        throw new NotFoundError('Payment record not found for order');
      }

      await client.query(`UPDATE payment_events SET payment_id = $1 WHERE id = $2`, [
        payment.id,
        insertEvent.rows[0].id,
      ]);

      if (event.eventType === 'payment.succeeded') {
        await client.query(
          `UPDATE payments SET status = 'CAPTURED', provider_intent_id = $1, updated_at = NOW() WHERE id = $2`,
          [event.providerIntentId, payment.id]
        );
        await commitReservationsForOrder(client, event.orderId);
        await transitionOrderStatus(client, event.orderId, 'PAID', undefined, 'Payment captured via webhook');
        return { deduplicated: false, status: 'CAPTURED' };
      } else {
        await client.query(
          `UPDATE payments SET status = 'FAILED', updated_at = NOW() WHERE id = $1`,
          [payment.id]
        );
        await releaseReservationsForOrder(client, event.orderId, 'RELEASED');
        await transitionOrderStatus(client, event.orderId, 'CANCELLED', undefined, 'Payment failed via webhook');
        return { deduplicated: false, status: 'FAILED' };
      }
    });

    res.status(200).json({ success: true, data: outcome, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { query, withTransaction } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { NotFoundError, UnauthorizedError } from '../../utils/errors.js';
import { transitionOrderStatus } from '../orders/orderStateMachine.js';

export const shippingRouter = Router();
export const shippingWebhookRouter = Router();

const createShipmentSchema = z.object({
  carrier: z.string().min(2).max(80).default('SandboxExpress'),
  warehouseId: z.string().uuid().optional(),
});

const shippingWebhookSchema = z.object({
  trackingNumber: z.string().min(4).max(120),
  status: z.enum(['LABEL_CREATED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION']),
});

function verifySignature(rawBody: string, signature: string | undefined): boolean {
  if (!signature) return false;
  const expected = crypto
    .createHmac('sha256', env.SHIPPING_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

shippingRouter.post(
  '/orders/:orderId/shipments',
  authenticate,
  requireRoles('warehouse_operator', 'admin'),
  async (req, res, next) => {
    try {
      const input = createShipmentSchema.parse(req.body ?? {});
      const orderId = String(req.params.orderId);

      const shipment = await withTransaction(async (client) => {
        const orderRes = await client.query<{ id: string }>(
          `SELECT id FROM orders WHERE id = $1 FOR UPDATE`,
          [orderId]
        );
        if (!orderRes.rows[0]) throw new NotFoundError('Order not found');

        const itemRes = await client.query<{ seller_id: string }>(
          `SELECT seller_id FROM order_items WHERE order_id = $1 LIMIT 1`,
          [orderId]
        );
        if (!itemRes.rows[0]) throw new NotFoundError('Order items not found');

        const trackingNumber = `TRK-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const shipRes = await client.query(
          `INSERT INTO shipments (order_id, seller_id, warehouse_id, carrier, tracking_number, status, shipped_at)
           VALUES ($1, $2, $3, $4, $5, 'IN_TRANSIT', NOW())
           RETURNING *`,
          [orderId, itemRes.rows[0].seller_id, input.warehouseId ?? null, input.carrier, trackingNumber]
        );

        await transitionOrderStatus(client, orderId, 'SHIPPED', req.user!.userId, `Shipped via ${input.carrier}`);
        return shipRes.rows[0];
      });

      res.status(201).json({ success: true, data: shipment, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

shippingWebhookRouter.post('/shipping', async (req, res, next) => {
  try {
    const signature = req.header('x-webhook-signature');
    if (!verifySignature(JSON.stringify(req.body), signature)) {
      throw new UnauthorizedError('Invalid shipping webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const input = shippingWebhookSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const shipRes = await client.query<{ id: string; order_id: string; status: string }>(
        `SELECT id, order_id, status FROM shipments WHERE tracking_number = $1 FOR UPDATE`,
        [input.trackingNumber]
      );
      const shipment = shipRes.rows[0];
      if (!shipment) throw new NotFoundError('Shipment tracking number not found');

      if (shipment.status === input.status) {
        return { deduplicated: true, shipmentId: shipment.id, status: shipment.status };
      }

      await client.query(
        `UPDATE shipments
         SET status = $1,
             delivered_at = CASE WHEN $1 = 'DELIVERED' THEN NOW() ELSE delivered_at END,
             updated_at = NOW()
         WHERE id = $2`,
        [input.status, shipment.id]
      );

      if (input.status === 'DELIVERED') {
        await transitionOrderStatus(client, shipment.order_id, 'DELIVERED', undefined, 'Carrier confirmed delivery');
      }

      return { deduplicated: false, shipmentId: shipment.id, status: input.status };
    });

    res.status(200).json({ success: true, data: result, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

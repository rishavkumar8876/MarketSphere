import { PoolClient } from 'pg';
import { ConflictError } from '../../utils/errors.js';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'RESERVED'
  | 'PAID'
  | 'PROCESSING'
  | 'PARTIALLY_SHIPPED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'REFUNDED';

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['RESERVED', 'PAID', 'CANCELLED'],
  RESERVED: ['PAID', 'CANCELLED'],
  PAID: ['PROCESSING', 'PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
  PROCESSING: ['PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED'],
  PARTIALLY_SHIPPED: ['SHIPPED', 'DELIVERED'],
  SHIPPED: ['DELIVERED', 'RETURN_REQUESTED'],
  DELIVERED: ['RETURN_REQUESTED'],
  CANCELLED: [],
  RETURN_REQUESTED: ['REFUNDED', 'DELIVERED'],
  REFUNDED: [],
};

export function assertValidOrderTransition(fromStatus: OrderStatus, toStatus: OrderStatus) {
  const allowed = VALID_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new ConflictError(
      `Invalid order state transition from ${fromStatus} to ${toStatus}`,
      'INVALID_ORDER_TRANSITION'
    );
  }
}

export async function transitionOrderStatus(
  client: PoolClient,
  orderId: string,
  toStatus: OrderStatus,
  actorUserId?: string,
  reason?: string
) {
  const res = await client.query<{ status: OrderStatus }>(
    `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
    [orderId]
  );
  const current = res.rows[0]?.status;
  if (!current) {
    throw new ConflictError('Order not found for transition');
  }
  if (current === toStatus) return;

  assertValidOrderTransition(current, toStatus);

  await client.query(`UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`, [
    toStatus,
    orderId,
  ]);
  await client.query(
    `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [orderId, current, toStatus, actorUserId ?? null, reason ?? null]
  );
}

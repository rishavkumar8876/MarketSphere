import { PoolClient } from 'pg';
import { query, withTransaction } from '../../config/db.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';

export interface ReserveItemInput {
  variantId: string;
  qty: number;
}

export async function receiveOrAdjustStock(input: {
  variantId: string;
  warehouseId: string;
  qtyDelta: number;
  movementType: 'RECEIVE' | 'ADJUST';
  idempotencyKey: string;
  actorUserId: string;
  note?: string;
}) {
  if (input.movementType === 'RECEIVE' && input.qtyDelta <= 0) {
    throw new BadRequestError('Receive quantity must be positive');
  }

  return withTransaction(async (client) => {
    // Idempotency check
    const existingLedger = await client.query(
      `SELECT id, inventory_id, qty_delta FROM stock_ledger WHERE idempotency_key = $1`,
      [input.idempotencyKey]
    );
    if (existingLedger.rows[0]) {
      return { deduplicated: true, ledger: existingLedger.rows[0] };
    }

    // Ensure inventory row exists, then lock it
    await client.query(
      `INSERT INTO inventory (variant_id, warehouse_id, on_hand_qty, reserved_qty)
       VALUES ($1, $2, 0, 0)
       ON CONFLICT (variant_id, warehouse_id) DO NOTHING`,
      [input.variantId, input.warehouseId]
    );

    const invRes = await client.query<{ id: string; on_hand_qty: number; reserved_qty: number }>(
      `SELECT id, on_hand_qty, reserved_qty
       FROM inventory
       WHERE variant_id = $1 AND warehouse_id = $2
       FOR UPDATE`,
      [input.variantId, input.warehouseId]
    );
    const inv = invRes.rows[0];
    if (!inv) {
      throw new NotFoundError('Inventory record not found');
    }

    const nextOnHand = inv.on_hand_qty + input.qtyDelta;
    if (nextOnHand < inv.reserved_qty) {
      throw new ConflictError(
        `Cannot reduce on_hand_qty below reserved_qty (${inv.reserved_qty})`,
        'INVALID_STOCK_ADJUSTMENT'
      );
    }

    const updated = await client.query(
      `UPDATE inventory SET on_hand_qty = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [nextOnHand, inv.id]
    );

    const ledger = await client.query(
      `INSERT INTO stock_ledger (inventory_id, movement_type, qty_delta, idempotency_key, actor_user_id, note)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [inv.id, input.movementType, input.qtyDelta, input.idempotencyKey, input.actorUserId, input.note ?? null]
    );

    return { deduplicated: false, inventory: updated.rows[0], ledger: ledger.rows[0] };
  });
}

export async function reserveForOrder(
  client: PoolClient,
  orderId: string,
  items: ReserveItemInput[],
  actorUserId: string
) {
  // Deterministic lock ordering prevents deadlocks under concurrent checkouts
  const sorted = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

  for (const item of sorted) {
    const invRes = await client.query<{
      id: string;
      on_hand_qty: number;
      reserved_qty: number;
    }>(
      `SELECT id, on_hand_qty, reserved_qty
       FROM inventory
       WHERE variant_id = $1
       ORDER BY (on_hand_qty - reserved_qty) DESC
       FOR UPDATE`,
      [item.variantId]
    );

    let remaining = item.qty;
    for (const inv of invRes.rows) {
      if (remaining <= 0) break;
      const available = inv.on_hand_qty - inv.reserved_qty;
      if (available <= 0) continue;

      const take = Math.min(available, remaining);
      await client.query(
        `UPDATE inventory SET reserved_qty = reserved_qty + $1, updated_at = NOW() WHERE id = $2`,
        [take, inv.id]
      );

      await client.query(
        `INSERT INTO stock_reservations (order_id, inventory_id, qty, status, expires_at)
         VALUES ($1, $2, $3, 'ACTIVE', NOW() + INTERVAL '15 minutes')`,
        [orderId, inv.id, take]
      );

      await client.query(
        `INSERT INTO stock_ledger (inventory_id, movement_type, qty_delta, reference_type, reference_id, idempotency_key, actor_user_id)
         VALUES ($1, 'RESERVE', $2, 'ORDER', $3, $4, $5)
         ON CONFLICT (idempotency_key) DO NOTHING`,
        [inv.id, -take, orderId, `reserve:${orderId}:${inv.id}`, actorUserId]
      );

      remaining -= take;
    }

    if (remaining > 0) {
      throw new ConflictError(
        `Insufficient available stock for variant ${item.variantId}`,
        'INSUFFICIENT_STOCK'
      );
    }
  }
}

export async function commitReservationsForOrder(
  client: PoolClient,
  orderId: string,
  actorUserId?: string
) {
  const resRows = await client.query<{ id: string; inventory_id: string; qty: number }>(
    `SELECT id, inventory_id, qty
     FROM stock_reservations
     WHERE order_id = $1 AND status = 'ACTIVE'
     ORDER BY inventory_id ASC
     FOR UPDATE`,
    [orderId]
  );

  for (const r of resRows.rows) {
    await client.query(
      `UPDATE inventory
       SET on_hand_qty = on_hand_qty - $1,
           reserved_qty = reserved_qty - $1,
           updated_at = NOW()
       WHERE id = $2`,
      [r.qty, r.inventory_id]
    );
    await client.query(
      `UPDATE stock_reservations SET status = 'COMMITTED', updated_at = NOW() WHERE id = $1`,
      [r.id]
    );
    await client.query(
      `INSERT INTO stock_ledger (inventory_id, movement_type, qty_delta, reference_type, reference_id, idempotency_key, actor_user_id)
       VALUES ($1, 'COMMIT', $2, 'ORDER', $3, $4, $5)
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [r.inventory_id, -r.qty, orderId, `commit:${orderId}:${r.id}`, actorUserId ?? null]
    );
  }
}

export async function releaseReservationsForOrder(
  client: PoolClient,
  orderId: string,
  targetStatus: 'RELEASED' | 'EXPIRED',
  actorUserId?: string
) {
  const resRows = await client.query<{ id: string; inventory_id: string; qty: number }>(
    `SELECT id, inventory_id, qty
     FROM stock_reservations
     WHERE order_id = $1 AND status = 'ACTIVE'
     ORDER BY inventory_id ASC
     FOR UPDATE`,
    [orderId]
  );

  const movementType = targetStatus === 'EXPIRED' ? 'EXPIRE' : 'RELEASE';

  for (const r of resRows.rows) {
    await client.query(
      `UPDATE inventory
       SET reserved_qty = reserved_qty - $1,
           updated_at = NOW()
       WHERE id = $2`,
      [r.qty, r.inventory_id]
    );
    await client.query(
      `UPDATE stock_reservations SET status = $1, updated_at = NOW() WHERE id = $2`,
      [targetStatus, r.id]
    );
    await client.query(
      `INSERT INTO stock_ledger (inventory_id, movement_type, qty_delta, reference_type, reference_id, idempotency_key, actor_user_id)
       VALUES ($1, $2, $3, 'ORDER', $4, $5, $6)
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [r.inventory_id, movementType, r.qty, orderId, `${movementType.toLowerCase()}:${orderId}:${r.id}`, actorUserId ?? null]
    );
  }
}

export async function expireStaleReservations(): Promise<number> {
  return withTransaction(async (client) => {
    const expiredOrders = await client.query<{ order_id: string }>(
      `SELECT DISTINCT order_id
       FROM stock_reservations
       WHERE status = 'ACTIVE' AND expires_at < NOW()`
    );

    let count = 0;
    for (const row of expiredOrders.rows) {
      await releaseReservationsForOrder(client, row.order_id, 'EXPIRED');
      await client.query(
        `UPDATE orders SET status = 'CANCELLED', updated_at = NOW()
         WHERE id = $1 AND status IN ('PENDING_PAYMENT', 'RESERVED')`,
        [row.order_id]
      );
      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, reason)
         VALUES ($1, 'RESERVED', 'CANCELLED', 'Reservation expired')`,
        [row.order_id]
      );
      count++;
    }
    return count;
  });
}

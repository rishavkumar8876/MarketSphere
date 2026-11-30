import { describe, it, expect } from 'vitest';
import { assertValidOrderTransition } from '../src/modules/orders/orderStateMachine.js';
import { reserveForOrder } from '../src/modules/inventory/inventory.service.js';
import { signWebhookPayload } from '../src/modules/payments/payments.routes.js';
import { ConflictError } from '../src/utils/errors.js';

describe('Order State Machine', () => {
  it('allows valid lifecycle transitions', () => {
    expect(() => assertValidOrderTransition('RESERVED', 'PAID')).not.toThrow();
    expect(() => assertValidOrderTransition('PAID', 'SHIPPED')).not.toThrow();
    expect(() => assertValidOrderTransition('SHIPPED', 'DELIVERED')).not.toThrow();
    expect(() => assertValidOrderTransition('DELIVERED', 'RETURN_REQUESTED')).not.toThrow();
  });

  it('blocks invalid state transitions (e.g. CANCELLED -> PAID, DELIVERED -> RESERVED)', () => {
    expect(() => assertValidOrderTransition('CANCELLED', 'PAID')).toThrow(ConflictError);
    expect(() => assertValidOrderTransition('DELIVERED', 'RESERVED')).toThrow(ConflictError);
    expect(() => assertValidOrderTransition('REFUNDED', 'SHIPPED')).toThrow(ConflictError);
  });
});

describe('Concurrent Last-Item Inventory Reservation', () => {
  it('allows only one customer to reserve the last unit when two checkouts run concurrently', async () => {
    const onHand = 1;
    let reserved = 0;
    let lockTail = Promise.resolve();

    const runInTx = async (orderId: string, custId: string) => {
      let releaseTx!: () => void;
      const prev = lockTail;
      lockTail = new Promise((r) => {
        releaseTx = r;
      });
      await prev; // Wait for prior transaction holding FOR UPDATE lock to COMMIT/ROLLBACK
      try {
        const mockClient = {
          query: async (sql: string, params: unknown[] = []) => {
            if (sql.includes('FOR UPDATE')) {
              return { rows: [{ id: 'inv-1', on_hand_qty: onHand, reserved_qty: reserved }] };
            }
            if (sql.includes('UPDATE inventory SET reserved_qty')) {
              reserved += Number(params[0]);
            }
            return { rows: [] };
          },
        } as any;
        return await reserveForOrder(mockClient, orderId, [{ variantId: 'var-1', qty: 1 }], custId);
      } finally {
        releaseTx();
      }
    };

    const results = await Promise.allSettled([
      runInTx('order-1', 'cust-1'),
      runInTx('order-2', 'cust-2'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
    expect(reserved).toBe(1);
  });
});

describe('Webhook HMAC Signing', () => {
  it('generates deterministic HMAC-SHA256 signatures', () => {
    const payload = JSON.stringify({ eventId: 'evt_123', eventType: 'payment.succeeded' });
    const sig1 = signWebhookPayload(payload, 'test_secret');
    const sig2 = signWebhookPayload(payload, 'test_secret');
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(64);
  });
});

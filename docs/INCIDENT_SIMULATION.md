# MarketSphere Incident Simulation & RCA Runbook (Assessment 15)

This document details the 6 production-style incident scenarios, their root causes, implemented safeguards, and verification tests.

---

## 1. Overselling Under Concurrent Checkout
- **Symptom**: Two customers simultaneously check out the last remaining unit (`on_hand_qty = 1, reserved_qty = 0`), risking `reserved_qty = 2`.
- **Root Cause (if unprotected)**: Read-then-write race condition without row-level locking.
- **Implemented Fix**:
  - `reserveForOrder()` in `apps/api/src/modules/inventory/inventory.service.ts` sorts `variantId`s deterministically and acquires `SELECT ... FROM inventory WHERE variant_id = $1 FOR UPDATE` inside a PostgreSQL transaction.
  - Database `CHECK (reserved_qty >= 0 AND reserved_qty <= on_hand_qty)` acts as a hard last line of defense.
- **Verification**: `apps/api/tests/order-state-and-concurrency.test.ts` (`Concurrent Last-Item Inventory Reservation`) simulates simultaneous checkouts and verifies 1 succeeds and 1 fails with `ConflictError('INSUFFICIENT_STOCK')`.

## 2. Stale Stock Locked by Abandoned Checkouts
- **Symptom**: Customers abandon payment after `POST /checkout`, leaving `reserved_qty` elevated and blocking other buyers.
- **Root Cause**: No automated expiration of `ACTIVE` rows in `stock_reservations`.
- **Implemented Fix**:
  - Reservations expire after 15 minutes (`expires_at = NOW() + INTERVAL '15 minutes'`).
  - BullMQ repeatable job (`sweep-expired-reservations` every 60s in `apps/worker/src/index.ts`) and manual endpoint `POST /api/v1/warehouse/reservations/expire-sweep` atomically release expired reservations, decrement `reserved_qty`, append `EXPIRE` to `stock_ledger`, and cancel unpaid orders.

## 3. Payment / Order State Mismatch & Duplicate Webhooks
- **Symptom**: Payment gateway retries `payment.succeeded` webhook, or an invalid transition (e.g., `CANCELLED -> PAID`) is attempted.
- **Root Cause**: Missing webhook deduplication and unguarded state updates.
- **Implemented Fix**:
  - `payment_events` enforces `UNIQUE (provider, provider_event_id)` (`ON CONFLICT DO NOTHING`).
  - `payments.routes.ts` verifies HMAC-SHA256 `X-Webhook-Signature` using `crypto.timingSafeEqual`.
  - `orderStateMachine.ts` enforces `assertValidOrderTransition` and logs every change in `order_status_history`.
- **Verification**: `apps/api/tests/security-and-validation.test.ts` and `order-state-and-concurrency.test.ts`.

## 4. Slow Catalog Search
- **Symptom**: Product search degrades as catalog grows due to N+1 variant/stock queries.
- **Implemented Fix**:
  - `GET /api/v1/products` uses aggregated subqueries (`pv_min`, `inv_sum`) in a single paginated SQL query with `LIMIT/OFFSET` and indexed columns (`idx_products_category_status`, `idx_variants_price`, `idx_inventory_variant_id`).

## 5. Failed or Duplicate Shipping Callback
- **Symptom**: Carrier sends duplicate `DELIVERED` webhook or unsigned spoofed callback.
- **Implemented Fix**:
  - `POST /api/v1/webhooks/shipping` verifies HMAC signature, locks the `shipments` row `FOR UPDATE`, and short-circuits with `deduplicated: true` if `shipment.status === input.status`.

## 6. Duplicate Refund Requests
- **Symptom**: Support agent double-clicks Refund or network retry sends `POST /api/v1/support/refunds` twice.
- **Implemented Fix**:
  - `refunds` enforces `UNIQUE (idempotency_key)` and checks `alreadyRefunded + amountCents <= payment.amount_cents` inside a transaction with `FOR UPDATE` on `payments`.

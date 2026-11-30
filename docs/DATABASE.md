# MarketSphere Database Design

PostgreSQL 16 is the authoritative system of record. Schema migrations live in `apps/api/migrations/`.

## Core Design Principles
- **Monetary values**: Stored as integer minor units (`*_cents` `BIGINT`) to eliminate floating-point drift.
- **Concurrency control**: `reserveForOrder()` sorts `variantId`s deterministically to avoid deadlocks and acquires `SELECT ... FOR UPDATE` row locks on `inventory` inside a PostgreSQL transaction.
- **Constraints**:
  - `inventory`: `CHECK (on_hand_qty >= 0 AND reserved_qty >= 0 AND reserved_qty <= on_hand_qty)`
  - `orders`: `UNIQUE (customer_id, idempotency_key)`
  - `payment_events`: `UNIQUE (provider, provider_event_id)`
  - `stock_ledger` & `refunds`: `UNIQUE (idempotency_key)`

## Migrations & Seeding
```bash
npm --workspace=apps/api run migrate:up
npm --workspace=apps/api run seed
```

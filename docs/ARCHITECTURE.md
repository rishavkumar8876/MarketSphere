# MarketSphere Architecture

## Service Boundaries & Data Ownership
- **`apps/web` (Next.js App Router)**: Customer storefront and role-protected dashboards (Seller, Warehouse, Support, Admin). Owns UI state only; all business rules are enforced server-side.
- **`apps/api` (Express.js + TypeScript)**: Authoritative REST API owning PostgreSQL business records, authentication, RBAC, inventory reservations, checkout, orders, payments, shipping, returns, and settlements.
- **`apps/worker` (BullMQ + Redis)**: Executes asynchronous background jobs (60s reservation expiry sweep, email delivery, dead-letter queue capture).
- **`services/pricing-feed` (FastAPI + Pydantic)**: Stateless deterministic calculation engine for promotions, commissions, and bulk catalog feed normalization.
- **`services/recommendations` (FastAPI + Pydantic)**: Product recommendation & discovery service using synthetic browsing/purchase history with explainable cold-start fallbacks.

## Inter-Service Communication
- **API -> Python Services**: Internal HTTP with `X-Internal-Service-Key`, strict timeouts (`2s–5s`), bounded retries on 5xx/network failures, and PostgreSQL fallback if recommendations are unavailable.
- **Webhooks -> API**: HMAC-SHA256 signature verification (`crypto.timingSafeEqual`) + database event deduplication.

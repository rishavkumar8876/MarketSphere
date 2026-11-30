# MarketSphere Testing Guide

## Test Suites
- **Express API (`apps/api`)**: Vitest + Supertest covering health, JWT auth, RBAC, seller isolation, validation, HMAC webhook verification, file upload magic-byte checks, order state transitions, and concurrent last-item reservation.
- **Next.js Frontend (`apps/web`)**: Vitest + React Testing Library + Playwright E2E (`apps/web/tests/e2e/`).
- **Python Pricing & Feed Engine (`services/pricing-feed`)**: `pytest` + `TestClient` covering deterministic pricing, commissions, invalid feed rows, and 1,000-item benchmark.
- **Python Recommendations (`services/recommendations`)**: `pytest` + `TestClient` covering collaborative filtering, cold-start fallback, category discovery, and validation.

## Commands
```bash
npm run typecheck
npm run test:api
npm run test:web
python -m pytest services/pricing-feed/tests -v
python -m pytest services/recommendations/tests -v
```

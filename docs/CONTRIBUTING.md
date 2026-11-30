# Contributing to MarketSphere

1. Create a feature branch from `main` (e.g., `feat/cart-coupons`, `fix/reservation-expiry`).
2. Follow the PR checklist in `.github/pull_request_template.md`.
3. Any changes under `apps/api/migrations/` or `apps/api/src/middleware/` require review per `.github/CODEOWNERS`.
4. Ensure `npm run typecheck`, `npm run test:api`, `npm run test:web`, and `pytest` pass before requesting review.
5. Never commit `.env` files, real credentials, or private keys.

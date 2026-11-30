# MarketSphere Security Architecture

- **Password Hashing**: `bcryptjs` (cost 12 on registration).
- **JWT & Refresh Token Rotation**: Short-lived access tokens (`15m`), `HttpOnly` refresh cookies (`7d`) hashed with SHA-256 in PostgreSQL `refresh_tokens`. Reuse of a revoked refresh token immediately revokes the entire token family.
- **RBAC & Resource Isolation**:
  - `authenticate` + `requireRoles(...)` enforced on all protected routes.
  - Seller endpoints query `sellers.user_id = req.user.userId` and scope all product/variant/order queries by `seller_id`.
  - Customer order endpoints scope by `orders.customer_id = req.user.userId`.
- **Input Validation & Headers**: Zod schemas on all payloads, `helmet()`, strict `cors`, `express-rate-limit`, `pino` log redaction of `authorization`/`cookie`/`password`/`token`.
- **Secure File Uploads**: 2MB limit, MIME allowlist (`image/png`, `image/jpeg`, `image/webp`), and binary magic-byte verification.
- **Webhooks**: HMAC-SHA256 verification with `crypto.timingSafeEqual`.

# MarketSphere API Documentation

- **Interactive Swagger UI**: `http://localhost:4000/docs`
- **OpenAPI 3.0 JSON**: `http://localhost:4000/docs.json`
- **Postman Collection**: `infra/postman/MarketSphere.postman_collection.json`

## Key Endpoint Groups (`/api/v1`)
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Catalog**: `GET /categories`, `GET /products`, `GET /products/:slug`, `POST /products/:id/reviews`
- **Seller (isolated by `sellerId`)**: `POST /sellers/onboard`, `GET/PATCH /sellers/me`, `GET/POST/PATCH /seller/products`, `POST /seller/products/:id/variants`, `POST /seller/feeds/normalize`
- **Cart & Checkout**: `GET /cart`, `POST /cart/items`, `POST /cart/apply-coupon`, `POST /checkout` (`Idempotency-Key` required)
- **Warehouse**: `GET /warehouse/inventory`, `POST /warehouse/inventory/receive`, `POST /warehouse/inventory/adjust`, `POST /warehouse/reservations/expire-sweep`, `POST /warehouse/orders/:orderId/shipments`
- **Payments & Webhooks**: `POST /payments/intent`, `POST /webhooks/payments`, `POST /webhooks/shipping`
- **Returns & Support**: `POST /returns`, `POST /disputes`, `GET/PATCH /support/returns`, `POST /support/refunds` (`Idempotency-Key` required)
- **Admin**: `GET /admin/sellers`, `PATCH /admin/sellers/:id/status`, `POST /admin/settlements/run`, `GET /admin/analytics/overview`

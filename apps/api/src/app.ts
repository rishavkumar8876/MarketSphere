import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from './docs/openapi.js';
import { env } from './config/env.js';
import { checkDbHealth } from './config/db.js';
import { checkRedisHealth } from './config/redis.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { sellersRouter } from './modules/sellers/sellers.routes.js';
import { catalogRouter, sellerCatalogRouter } from './modules/catalog/catalog.routes.js';
import { warehouseRouter } from './modules/inventory/inventory.routes.js';
import { cartRouter } from './modules/cart/cart.routes.js';
import { checkoutRouter } from './modules/checkout/checkout.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { paymentsRouter, webhooksRouter } from './modules/payments/payments.routes.js';
import { returnsRouter, supportRouter } from './modules/returns/returns.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { shippingRouter, shippingWebhookRouter } from './modules/shipping/shipping.routes.js';
import { uploadsRouter } from './modules/uploads/uploads.routes.js';
import { recommendationsRouter } from './modules/recommendations/recommendations.routes.js';

export const app = express();

app.set('trust proxy', 1);
app.use(requestIdMiddleware);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

if (env.NODE_ENV !== 'test') {
  app.use(
    '/api/',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );
}

const startedAt = Date.now();

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'marketsphere-api',
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
  });
});

app.get('/ready', async (_req, res) => {
  const [dbOk, redisOk] = await Promise.all([checkDbHealth(), checkRedisHealth()]);
  const ready = dbOk && redisOk;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'degraded',
    dependencies: {
      postgres: dbOk ? 'up' : 'down',
      redis: redisOk ? 'up' : 'down',
    },
  });
});

app.get('/api/v1/status', (req, res) => {
  res.status(200).json({
    success: true,
    data: { service: 'marketsphere-api', version: 'v1' },
    requestId: req.requestId,
  });
});

app.get('/docs.json', (_req, res) => {
  res.status(200).json(openApiSpec);
});
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Core API v1 routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/sellers', sellersRouter);
app.use('/api/v1/seller', sellerCatalogRouter);
app.use('/api/v1', catalogRouter);
app.use('/api/v1/warehouse', warehouseRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/checkout', checkoutRouter);
app.use('/api/v1/orders', ordersRouter);
app.use('/api/v1/payments', paymentsRouter);
app.use('/api/v1/webhooks', webhooksRouter);
app.use('/api/v1/webhooks', shippingWebhookRouter);
app.use('/api/v1/warehouse', shippingRouter);
app.use('/api/v1/uploads', uploadsRouter);
app.use('/api/v1', recommendationsRouter);
app.use('/api/v1', returnsRouter);
app.use('/api/v1/support', supportRouter);
app.use('/api/v1/admin', adminRouter);

app.use(errorHandler);

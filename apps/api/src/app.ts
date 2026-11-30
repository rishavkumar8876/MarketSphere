import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { checkDbHealth } from './config/db.js';
import { checkRedisHealth } from './config/redis.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { errorHandler } from './middleware/errorHandler.js';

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

app.use(errorHandler);

import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { pool } from './config/db.js';
import { redis } from './config/redis.js';

const server = app.listen(env.API_PORT, () => {
  logger.info({ port: env.API_PORT, env: env.NODE_ENV }, 'MarketSphere API started');
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down MarketSphere API gracefully');
  server.close(async () => {
    await pool.end().catch(() => undefined);
    await redis.quit().catch(() => undefined);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

import dotenv from 'dotenv';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { Pool } from 'pg';
import pino from 'pino';

dotenv.config();

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const databaseUrl =
  process.env.DATABASE_URL ||
  'postgresql://marketsphere:marketsphere_dev_password@localhost:5432/marketsphere';

const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const pool = new Pool({ connectionString: databaseUrl, max: 5 });

export const QUEUE_NAMES = {
  EMAIL: 'email-notifications',
  RESERVATION_EXPIRY: 'reservation-expiry',
  FEED_PROCESSING: 'feed-processing',
  DEAD_LETTER: 'dead-letter-queue',
} as const;

async function expireReservationsInDb(): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const expiredOrders = await client.query<{ order_id: string }>(
      `SELECT DISTINCT order_id
       FROM stock_reservations
       WHERE status = 'ACTIVE' AND expires_at < NOW()`
    );

    let releasedOrders = 0;
    for (const row of expiredOrders.rows) {
      const resRows = await client.query<{ id: string; inventory_id: string; qty: number }>(
        `SELECT id, inventory_id, qty
         FROM stock_reservations
         WHERE order_id = $1 AND status = 'ACTIVE'
         ORDER BY inventory_id ASC
         FOR UPDATE`,
        [row.order_id]
      );

      for (const r of resRows.rows) {
        await client.query(
          `UPDATE inventory SET reserved_qty = reserved_qty - $1, updated_at = NOW() WHERE id = $2`,
          [r.qty, r.inventory_id]
        );
        await client.query(
          `UPDATE stock_reservations SET status = 'EXPIRED', updated_at = NOW() WHERE id = $1`,
          [r.id]
        );
        await client.query(
          `INSERT INTO stock_ledger (inventory_id, movement_type, qty_delta, reference_type, reference_id, idempotency_key)
           VALUES ($1, 'EXPIRE', $2, 'ORDER', $3, $4)
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [r.inventory_id, r.qty, row.order_id, `expire:${row.order_id}:${r.id}`]
        );
      }

      await client.query(
        `UPDATE orders SET status = 'CANCELLED', updated_at = NOW()
         WHERE id = $1 AND status IN ('PENDING_PAYMENT', 'RESERVED')`,
        [row.order_id]
      );
      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, reason)
         VALUES ($1, 'RESERVED', 'CANCELLED', 'Background worker reservation expiry')`,
        [row.order_id]
      );
      releasedOrders++;
    }
    await client.query('COMMIT');
    return releasedOrders;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function startWorker() {
  const reservationQueue = new Queue(QUEUE_NAMES.RESERVATION_EXPIRY, { connection });
  const dlq = new Queue(QUEUE_NAMES.DEAD_LETTER, { connection });

  await reservationQueue.upsertJobScheduler(
    'sweep-expired-reservations',
    { every: 60_000 },
    { name: 'sweep', data: {}, opts: { attempts: 3, backoff: { type: 'exponential', delay: 2000 } } }
  );

  const emailWorker = new Worker(
    QUEUE_NAMES.EMAIL,
    async (job) => {
      logger.info({ jobId: job.id, to: job.data?.to, subject: job.data?.subject }, 'Delivered email via SMTP sandbox');
    },
    { connection, concurrency: 5 }
  );

  const reservationWorker = new Worker(
    QUEUE_NAMES.RESERVATION_EXPIRY,
    async (job) => {
      const count = await expireReservationsInDb();
      if (count > 0) {
        logger.info({ jobId: job.id, expiredOrdersCount: count }, 'Expired stale stock reservations');
      }
    },
    { connection, concurrency: 1 }
  );

  for (const w of [emailWorker, reservationWorker]) {
    w.on('failed', async (job, err) => {
      logger.error({ jobId: job?.id, queue: w.name, err: err.message }, 'Worker job failed');
      if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
        await dlq.add('failed-job', {
          sourceQueue: w.name,
          jobId: job.id,
          data: job.data,
          error: err.message,
          failedAt: new Date().toISOString(),
        });
      }
    });
  }

  const shutdown = async () => {
    logger.info('Shutting down MarketSphere worker');
    await emailWorker.close();
    await reservationWorker.close();
    await reservationQueue.close();
    await dlq.close();
    await pool.end().catch(() => undefined);
    await connection.quit();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  logger.info('MarketSphere background worker started');
}

startWorker().catch((err) => {
  logger.error({ err }, 'Worker failed to start');
  process.exit(1);
});

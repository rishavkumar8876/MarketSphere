import dotenv from 'dotenv';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import pino from 'pino';

dotenv.config();

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

export const QUEUE_NAMES = {
  EMAIL: 'email-notifications',
  RESERVATION_EXPIRY: 'reservation-expiry',
  FEED_PROCESSING: 'feed-processing',
} as const;

async function startWorker() {
  const reservationQueue = new Queue(QUEUE_NAMES.RESERVATION_EXPIRY, { connection });

  // Schedule repeatable reservation expiry sweep every 60 seconds
  await reservationQueue.upsertJobScheduler(
    'sweep-expired-reservations',
    { every: 60_000 },
    { name: 'sweep', data: {} }
  );

  const emailWorker = new Worker(
    QUEUE_NAMES.EMAIL,
    async (job) => {
      logger.info({ jobId: job.id, to: job.data?.to, subject: job.data?.subject }, 'Processing email job');
    },
    { connection, concurrency: 5 }
  );

  const reservationWorker = new Worker(
    QUEUE_NAMES.RESERVATION_EXPIRY,
    async (job) => {
      logger.info({ jobId: job.id }, 'Running reservation expiry sweep');
    },
    { connection, concurrency: 1 }
  );

  for (const w of [emailWorker, reservationWorker]) {
    w.on('failed', (job, err) => {
      logger.error({ jobId: job?.id, queue: w.name, err: err.message }, 'Worker job failed');
    });
  }

  const shutdown = async () => {
    logger.info('Shutting down MarketSphere worker');
    await emailWorker.close();
    await reservationWorker.close();
    await reservationQueue.close();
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

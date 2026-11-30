import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { query } from '../config/db.js';
import { fetchWithRetry } from './httpClient.js';

export async function getRecommendationsWithFallback(userId?: string, limit = 5) {
  try {
    const path = userId
      ? `/v1/recommendations/user/${encodeURIComponent(userId)}?limit=${limit}`
      : `/v1/discovery/trending?limit=${limit}`;

    const resp = await fetchWithRetry(`${env.RECOMMENDATION_SERVICE_URL}${path}`, {
      timeoutMs: 2000,
      retries: 1,
    });
    if (resp.ok) {
      return await resp.json();
    }
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'Recommendation service unavailable; using PostgreSQL fallback');
  }

  // Graceful DB fallback
  const fallback = await query(
    `SELECT p.id AS product_id, p.slug, p.title, c.slug AS category
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.status = 'ACTIVE'
     ORDER BY p.created_at DESC
     LIMIT $1`,
    [limit]
  );

  return {
    strategy: 'postgres_fallback',
    items: fallback.rows.map((r) => ({
      ...r,
      score: 1.0,
      reason: 'Fallback: latest active marketplace products',
    })),
  };
}

export async function normalizeCatalogFeed(items: unknown[]) {
  const resp = await fetchWithRetry(`${env.PRICING_SERVICE_URL}/v1/feeds/normalize`, {
    method: 'POST',
    timeoutMs: 5000,
    retries: 1,
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY,
    },
    body: JSON.stringify({ items }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Pricing/Feed service error (${resp.status}): ${text}`);
  }
  return await resp.json();
}

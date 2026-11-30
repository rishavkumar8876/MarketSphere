import { logger } from '../config/logger.js';

export interface FetchWithRetryOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
}

export async function fetchWithRetry(url: string, options: FetchWithRetryOptions = {}): Promise<Response> {
  const { timeoutMs = 3000, retries = 2, ...init } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (response.status >= 500 && attempt < retries) {
        logger.warn({ url, status: response.status, attempt }, 'Upstream 5xx; retrying');
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) {
        logger.warn({ url, attempt, err: (err as Error).message }, 'Upstream network/timeout error; retrying');
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        continue;
      }
    }
  }
  throw lastError;
}

/**
 * utils/retry.ts · 网络请求重试 + 指数退避
 *
 * Sprint 0:仅骨架,所有 service 直接调,后续 Sprint 接入。
 */

export interface RetryOptions {
  retries?: number;       // 默认 2(共 3 次)
  baseDelayMs?: number;   // 默认 1000
  maxDelayMs?: number;    // 默认 4000
  shouldRetry?: (err: unknown) => boolean;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: RetryOptions = {},
): Promise<T> {
  const {
    retries = 2,
    baseDelayMs = 1000,
    maxDelayMs = 4000,
    shouldRetry = () => true,
  } = opts;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === retries || !shouldRetry(err)) {
        throw err;
      }
      const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      await sleep(delay);
    }
  }
  throw lastErr;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

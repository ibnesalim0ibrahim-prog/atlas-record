export const LIMITED_CONNECTION_MESSAGE =
  'الاتصال محدود، تابع التحرير بشكل عادي، الإعلانات والذكاء الاصطناعي يحتاجان إلى اتصال كامل';

export const RETRY_BUTTON_LABEL = 'حاول مرة أخرى';

export interface RetryFetchOptions {
  /** Number of automatic retries after the first failure (default: 3) */
  retries?: number;
  /** Per-attempt timeout in milliseconds (default: 10000) */
  timeoutMs?: number;
  /** Base delay between retries in milliseconds (default: 500) */
  backoffMs?: number;
  /** Optional callback fired on each retry attempt */
  onRetry?: (attempt: number, maxRetries: number) => void;
}

export class NetworkResilienceError extends Error {
  public readonly isNetworkFailure: boolean;
  public readonly isTimeout: boolean;

  constructor(message: string, isNetworkFailure = true, isTimeout = false) {
    super(message);
    this.name = 'NetworkResilienceError';
    this.isNetworkFailure = isNetworkFailure;
    this.isTimeout = isTimeout;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Fetches with a hard timeout and automatic retries (default 3 retries).
 * Never hangs infinitely on *6, *3, VPN, weak 3G, or offline connections.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  options: RetryFetchOptions = {},
): Promise<Response> {
  const retries = options.retries ?? 3;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const backoffMs = options.backoffMs ?? 500;

  let lastErr: unknown = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const mergedSignal = init.signal || controller.signal;
      const response = await fetch(url, {
        ...init,
        signal: mergedSignal,
      });
      window.clearTimeout(timer);

      // Retry only transient server/rate-limit errors, not normal 4xx responses
      if ((response.status >= 500 || response.status === 429) && attempt < retries) {
        options.onRetry?.(attempt + 1, retries);
        await delay(backoffMs * (attempt + 1));
        continue;
      }

      return response;
    } catch (err) {
      window.clearTimeout(timer);
      lastErr = err;
      const isAbort =
        err instanceof DOMException && err.name === 'AbortError';

      if (attempt < retries && !init.signal?.aborted) {
        options.onRetry?.(attempt + 1, retries);
        await delay(backoffMs * (attempt + 1));
        continue;
      }

      throw new NetworkResilienceError(
        LIMITED_CONNECTION_MESSAGE,
        true,
        isAbort,
      );
    }
  }

  throw lastErr instanceof Error
    ? new NetworkResilienceError(LIMITED_CONNECTION_MESSAGE, true, false)
    : new NetworkResilienceError(LIMITED_CONNECTION_MESSAGE, true, false);
}

/**
 * Races any promise against a strict timeout so loading states can never freeze forever.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string = LIMITED_CONNECTION_MESSAGE,
): Promise<T> {
  let timerId: number | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timerId = window.setTimeout(() => {
          reject(new NetworkResilienceError(timeoutMessage, true, true));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timerId !== null) window.clearTimeout(timerId);
  }
}

/**
 * Lightweight background connectivity probe against our own /api/health endpoint.
 * Never blocks VPN and cleanly distinguishes full access vs limited (*6 / *3) vs offline.
 */
export async function probeServerConnectivity(
  timeoutMs = 3500,
): Promise<{reachable: boolean; rttMs: number}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {reachable: false, rttMs: 0};
  }
  const start = performance.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    return {
      reachable: res.ok,
      rttMs: Math.round(performance.now() - start),
    };
  } catch {
    window.clearTimeout(timer);
    return {
      reachable: false,
      rttMs: Math.round(performance.now() - start),
    };
  }
}

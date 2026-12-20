/**
 * Resilient fetch wrapper for internal Python FastAPI AI microservices.
 *
 * When local AI services (uvicorn) sit idle for a long time, pooled Node.js
 * (undici) keep-alive sockets can go half-closed and throw `TypeError: fetch failed`
 * (`UND_ERR_SOCKET` / `ECONNRESET` / `other side closed`) on the first request.
 * Retrying briefly opens a fresh TCP connection transparently without changing
 * request headers or impacting normal single-call behavior.
 */

const RETRYABLE_PATTERNS = [
  'fetch failed',
  'econnreset',
  'epipe',
  'und_err_socket',
  'other side closed',
  'socket hang up',
  'econnrefused',
  'etimedout',
];

function isRetryableNetworkError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as {
    name?: string;
    message?: string;
    code?: string;
    cause?: { code?: string; message?: string };
  };
  if (err.name === 'TimeoutError' || err.name === 'AbortError') {
    return false;
  }
  const haystack = [
    err.message ?? '',
    err.code ?? '',
    err.cause?.code ?? '',
    err.cause?.message ?? '',
  ]
    .join(' ')
    .toLowerCase();
  return RETRYABLE_PATTERNS.some((pat) => haystack.includes(pat));
}

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function fetchAiWithRetry(
  url: string,
  initOrFactory: RequestInit | (() => RequestInit),
  maxRetries = 2,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const init =
      typeof initOrFactory === 'function' ? initOrFactory() : initOrFactory;
    try {
      return await fetch(url, init);
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && isRetryableNetworkError(error)) {
        await delay(250 * (attempt + 1));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

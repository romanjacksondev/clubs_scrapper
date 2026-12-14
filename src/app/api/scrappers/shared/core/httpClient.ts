export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export interface HttpRequestOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  accept?: string;
  acceptLanguage?: string;
  referer?: string;
  origin?: string;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export function buildBrowserHeaders(opts: HttpRequestOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': DEFAULT_USER_AGENT,
    Accept:
      opts.accept ??
      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': opts.acceptLanguage ?? 'en-US,en;q=0.9',
  };
  if (opts.referer) headers.Referer = opts.referer;
  if (opts.origin) headers.Origin = opts.origin;
  if (opts.headers) Object.assign(headers, opts.headers);
  return headers;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch wrapper with real AbortSignal timeout and exponential backoff retries
 * for transient network failures, timeouts, HTTP 429 and 5xx responses.
 */
export async function fetchWithRetry(
  url: string,
  opts: HttpRequestOptions = {},
): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const retries = opts.retries ?? 2;
  const retryDelayMs = opts.retryDelayMs ?? 1_000;
  const headers = buildBrowserHeaders(opts);

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!isRetryableStatus(res.status) || attempt === retries) {
        return res;
      }

      lastError = new Error(`HTTP ${res.status} for ${url}`);
    } catch (err) {
      lastError = err;
      if (attempt === retries) throw err;
    }

    const backoff = retryDelayMs * Math.pow(2, attempt);
    await sleep(backoff);
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function fetchJson<T = unknown>(
  url: string,
  opts: HttpRequestOptions = {},
): Promise<T> {
  const res = await fetchWithRetry(url, {
    accept: 'application/json, text/plain, */*',
    ...opts,
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching JSON from ${url}`);
  }

  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error(`Empty JSON response from ${url}`);
  }
  if (trimmed.startsWith('<')) {
    throw new Error(`Expected JSON but received HTML from ${url} ("${trimmed.slice(0, 60)}")`);
  }

  return JSON.parse(trimmed) as T;
}

export async function fetchHtml(url: string, opts: HttpRequestOptions = {}): Promise<string> {
  const res = await fetchWithRetry(url, opts);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching HTML from ${url}`);
  }
  return res.text();
}

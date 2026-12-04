export type HttpRequest = { url: string; body?: unknown };
export type HttpResult = { status: number; json: unknown };
export type Fetcher = (req: HttpRequest) => Promise<HttpResult>;

const TIMEOUT_MS = 20_000;

// Keys never contain API keys, so fixtures are safe to commit.
export function requestKey(req: HttpRequest): string {
  const url = req.url.replace(/([?&](?:apikey|api_key|key|token|dkey)=)[^&]*/gi, '$1REDACTED');
  return req.body === undefined ? `GET ${url}` : `POST ${url} ${JSON.stringify(req.body)}`;
}

export const liveFetcher: Fetcher = async (req) => {
  const res = await fetch(req.url, {
    method: req.body === undefined ? 'GET' : 'POST',
    headers: req.body === undefined ? {} : { 'content-type': 'application/json' },
    body: req.body === undefined ? undefined : JSON.stringify(req.body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { nonJsonBody: text.slice(0, 200) };
  }
  return { status: res.status, json };
};

export function recordingFetcher(inner: Fetcher, store: Map<string, HttpResult>): Fetcher {
  return async (req) => {
    const key = requestKey(req);
    const hit = store.get(key);
    if (hit) return hit;
    const result = await inner(req);
    store.set(key, result);
    return result;
  };
}

export function replayFetcher(fixtures: Readonly<Record<string, HttpResult>>): Fetcher {
  return async (req) => {
    const key = requestKey(req);
    const hit = fixtures[key];
    if (!hit) throw new Error(`No fixture for request: ${key.slice(0, 300)}`);
    return hit;
  };
}

export type RetryOpts = { attempts: number; baseDelayMs: number };
const DEFAULT_RETRY: RetryOpts = { attempts: 4, baseDelayMs: 2_000 };

function isRateLimited(r: HttpResult): boolean {
  if (r.status === 429) return true;
  const msg = (r.json as { error?: { message?: string } } | null)?.error?.message ?? '';
  return /rate limit|too many requests/i.test(msg);
}

// Free public endpoints throttle bursts; back off exponentially instead of failing the tool.
export function retryingFetcher(inner: Fetcher, opts: RetryOpts = DEFAULT_RETRY): Fetcher {
  return async (req) => {
    let result = await inner(req);
    for (let attempt = 1; attempt < opts.attempts && isRateLimited(result); attempt++) {
      await new Promise((r) => setTimeout(r, opts.baseDelayMs * 2 ** (attempt - 1)));
      result = await inner(req);
    }
    return result;
  };
}

export const networkFetcher: Fetcher = retryingFetcher(liveFetcher);

// Deduplicates identical in-flight and finished requests within one run.
export function memoFetcher(inner: Fetcher): Fetcher {
  const seen = new Map<string, Promise<HttpResult>>();
  return (req) => {
    const key = requestKey(req);
    const existing = seen.get(key);
    if (existing) return existing;
    const p = inner(req);
    seen.set(key, p);
    p.catch(() => seen.delete(key));
    return p;
  };
}

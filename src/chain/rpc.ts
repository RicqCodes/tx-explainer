import type { Fetcher } from './http.ts';

export type Rpc = <T>(method: string, params: unknown[]) => Promise<T>;

export class RpcError extends Error {
  readonly code: number | undefined;
  readonly data: unknown;
  constructor(message: string, code?: number, data?: unknown) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

// Load-balanced public RPCs mix archive and pruned nodes; old blocks then fail at random.
// Pruned nodes answer null for old txs and blocks instead of an error.
const NULL_MAY_BE_PRUNED = new Set(['eth_getTransactionByHash', 'eth_getTransactionReceipt', 'eth_getBlockByNumber']);
const HISTORY_MISSING = /pruned|archive|missing trie node|header not found|history/i;
// Free endpoints throttle bursts; the next endpoint usually still answers.
const RATE_LIMITED = /rate limit|too many requests|no available upstream/i;

async function callOnce<T>(fetcher: Fetcher, url: string, method: string, params: unknown[]): Promise<T> {
  // Fixed id keeps request keys stable for fixture replay.
  const { status, json } = await fetcher({ url, body: { jsonrpc: '2.0', id: 1, method, params } });
  const body = json as { result?: T; error?: { message: string; code?: number; data?: unknown } } | null;
  if (body?.error) throw new RpcError(`${method}: ${body.error.message}`, body.error.code, body.error.data);
  if (status >= 400 || !body || !('result' in body)) throw new RpcError(`${method}: HTTP ${status}`);
  return body.result as T;
}

export function makeRpc(fetcher: Fetcher, urls: string | readonly string[]): Rpc {
  const list = typeof urls === 'string' ? [urls] : urls;
  return async <T>(method: string, params: unknown[]): Promise<T> => {
    let lastError: unknown;
    for (const url of list) {
      try {
        const result = await callOnce<T>(fetcher, url, method, params);
        if (result === null && NULL_MAY_BE_PRUNED.has(method) && url !== list.at(-1)) continue;
        return result;
      } catch (err) {
        lastError = err;
        if (!(err instanceof RpcError) || !(HISTORY_MISSING.test(err.message) || RATE_LIMITED.test(err.message))) throw err;
      }
    }
    if (lastError) throw lastError;
    return null as T;
  };
}

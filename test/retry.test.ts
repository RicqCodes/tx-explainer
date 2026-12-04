import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retryingFetcher, type HttpResult } from '../src/chain/http.ts';

const ok: HttpResult = { status: 200, json: { jsonrpc: '2.0', id: 1, result: '0x1' } };
const limited: HttpResult = { status: 429, json: null };
const limitedRpc: HttpResult = { status: 200, json: { jsonrpc: '2.0', id: 1, error: { code: -32005, message: 'You reached Public endpoint rate limit' } } };

function scripted(responses: HttpResult[]) {
  let calls = 0;
  return { fetcher: async () => responses[Math.min(calls++, responses.length - 1)]!, count: () => calls };
}

test('retries on HTTP 429 and on rate-limit RPC errors, then succeeds', async () => {
  const s = scripted([limited, limitedRpc, ok]);
  const r = await retryingFetcher(s.fetcher, { attempts: 3, baseDelayMs: 1 })({ url: 'x' });
  assert.deepEqual(r, ok);
  assert.equal(s.count(), 3);
});

test('gives up after the last attempt and returns the limited response', async () => {
  const s = scripted([limited]);
  const r = await retryingFetcher(s.fetcher, { attempts: 2, baseDelayMs: 1 })({ url: 'x' });
  assert.equal(r.status, 429);
  assert.equal(s.count(), 2);
});

test('does not retry ordinary errors', async () => {
  const s = scripted([{ status: 404, json: null }]);
  await retryingFetcher(s.fetcher, { attempts: 3, baseDelayMs: 1 })({ url: 'x' });
  assert.equal(s.count(), 1);
});

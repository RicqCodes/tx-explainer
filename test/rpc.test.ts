import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRpc } from '../src/chain/rpc.ts';
import type { Fetcher } from '../src/chain/http.ts';

const pruned = { status: 200, json: { jsonrpc: '2.0', id: 1, error: { code: 4444, message: 'pruned history unavailable: requested 14602790, earliest available 15500000' } } };
const good = { status: 200, json: { jsonrpc: '2.0', id: 1, result: '0xabc' } };

test('falls back to the next endpoint when the first has pruned the history', async () => {
  const hits: string[] = [];
  const fetcher: Fetcher = async (req) => (hits.push(req.url), req.url === 'https://a' ? pruned : good);
  const rpc = makeRpc(fetcher, ['https://a', 'https://b']);
  assert.equal(await rpc('eth_getBlockByNumber', ['0x1', false]), '0xabc');
  assert.deepEqual(hits, ['https://a', 'https://b']);
});

test('ordinary rpc errors do not fall back', async () => {
  const hits: string[] = [];
  const fetcher: Fetcher = async (req) => (hits.push(req.url), { status: 200, json: { jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'execution reverted' } } });
  await assert.rejects(makeRpc(fetcher, ['https://a', 'https://b'])('eth_call', []), /execution reverted/);
  assert.deepEqual(hits, ['https://a']);
});

test('a null transaction from a pruned node is double-checked with the next endpoint', async () => {
  const fetcher: Fetcher = async (req) => (req.url === 'https://a' ? { status: 200, json: { jsonrpc: '2.0', id: 1, result: null } } : good);
  assert.equal(await makeRpc(fetcher, ['https://a', 'https://b'])('eth_getTransactionByHash', ['0x1']), '0xabc');
});

test('null stays null when every endpoint says so, and for methods where null is a real answer', async () => {
  const hits: string[] = [];
  const fetcher: Fetcher = async (req) => (hits.push(req.url), { status: 200, json: { jsonrpc: '2.0', id: 1, result: null } });
  assert.equal(await makeRpc(fetcher, ['https://a', 'https://b'])('eth_getTransactionReceipt', ['0x1']), null);
  hits.length = 0;
  assert.equal(await makeRpc(fetcher, ['https://a', 'https://b'])('eth_call', []), null);
  assert.deepEqual(hits, ['https://a']);
});

test('a rate-limited endpoint falls through to the next one', async () => {
  const limited = { status: 200, json: { jsonrpc: '2.0', id: 1, error: { code: 35, message: 'You reached Public endpoint rate limit, please upgrade to paid plan' } } };
  const hits: string[] = [];
  const fetcher: Fetcher = async (req) => (hits.push(req.url), req.url === 'https://a' ? limited : good);
  assert.equal(await makeRpc(fetcher, ['https://a', 'https://b'])('eth_getTransactionReceipt', ['0x1']), '0xabc');
  assert.deepEqual(hits, ['https://a', 'https://b']);
});

test('an endpoint with no upstream for old data falls through to the next one', async () => {
  const none = { status: 200, json: { jsonrpc: '2.0', id: 1, error: { code: -32603, message: 'no available upstreams' } } };
  const fetcher: Fetcher = async (req) => (req.url === 'https://a' ? none : good);
  assert.equal(await makeRpc(fetcher, ['https://a', 'https://b'])('eth_getTransactionReceipt', ['0x1']), '0xabc');
});

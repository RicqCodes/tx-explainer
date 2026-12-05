import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nativePriceFallback } from '../src/chain/prices.ts';
import { rowLabel } from '../src/tools/get-balance-changes.ts';
import type { Fetcher } from '../src/chain/http.ts';

test('when the wrapped native token has no price, the native coin price is used instead', async () => {
  const urls: string[] = [];
  const fetcher: Fetcher = async (req) => (urls.push(req.url), { status: 200, json: { coins: { 'coingecko:ethereum': { price: 2900.5 } } } });
  assert.equal(await nativePriceFallback(fetcher, ['ethereum'], 1715644800), 2900.5);
  assert.match(urls[0]!, /\/1715644800\/coingecko:ethereum$/);
});

test('the first native coin id with a price wins, and none gives null', async () => {
  const fetcher: Fetcher = async () => ({ status: 200, json: { coins: { 'coingecko:matic-network': { price: 0.9 } } } });
  assert.equal(await nativePriceFallback(fetcher, ['polygon-ecosystem-token', 'matic-network'], 1), 0.9);
  const empty: Fetcher = async () => ({ status: 200, json: { coins: {} } });
  assert.equal(await nativePriceFallback(empty, ['ethereum'], 1), null);
});

test('the zero address is never labelled the block builder, even where it collects fees', () => {
  const zero = '0x0000000000000000000000000000000000000000';
  assert.equal(rowLabel('polygon', zero, zero), null);
  assert.equal(rowLabel('ethereum', '0x4838b106fce9647bdf1e7877bf73ce8b0bad5f97', '0x4838b106fce9647bdf1e7877bf73ce8b0bad5f97'), 'block fee recipient (builder)');
  assert.equal(rowLabel('ethereum', '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', zero), 'WETH');
});

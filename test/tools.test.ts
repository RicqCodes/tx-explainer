import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { replayFetcher, type HttpResult } from '../src/chain/http.ts';
import { makeContext } from '../src/tools/context.ts';
import { getTransaction } from '../src/tools/get-transaction.ts';
import { getDecodedLogs } from '../src/tools/get-decoded-logs.ts';
import { getBalanceChanges } from '../src/tools/get-balance-changes.ts';
import { CASES, type CaseName } from './cases.ts';

const SENDER = '0x8bb88a3eafd6ba0b6cce254c0c447c4cf5860afe';
const TRIA = '0x228bec415ade4b61d7caf0adf8c91eac587ba369';
const USDT = '0xdac17f958d2ee523a2206206994597c13d831ec7';
const RAW_WORD = /0x[0-9a-f]{64}/i;

function ctxFor(name: CaseName) {
  const fixtures = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')) as Record<string, HttpResult>;
  return makeContext('ethereum', replayFetcher(fixtures));
}

test('swap: get_transaction decodes the router call from the verified abi', async () => {
  const tx = await getTransaction(ctxFor('swap'), CASES.swap);
  assert.ok(!('error' in tx));
  assert.equal(tx.status, 'success');
  assert.equal(tx.block, 26552666);
  assert.equal(tx.to?.label, 'Uniswap Universal Router (V4)');
  assert.equal(tx.method?.name, 'execute');
  assert.equal(tx.method?.source, 'verified_abi');
  assert.deepEqual(tx.method?.router_steps, ['PERMIT2_PERMIT', 'V3_SWAP_EXACT_IN']);
  assert.equal(tx.revert, null);
  assert.equal(tx.log_count, 4);
});

test('swap: logs have amounts scaled by token decimals', async () => {
  const out = await getDecodedLogs(ctxFor('swap'), CASES.swap);
  assert.ok(!('error' in out));
  assert.equal(out.total, 4);
  assert.deepEqual(out.logs.map((l) => l.event), ['Permit', 'Transfer', 'Transfer', 'Swap']);
  const usdt = out.logs.find((l) => l.address === USDT);
  assert.deepEqual(usdt?.args?.value, { amount: '282.770408', symbol: 'USDT', token_address: USDT });
  const swap = out.logs.find((l) => l.event === 'Swap');
  assert.equal((swap?.args?.amount1 as { amount: string }).amount, '-282.770408');
});

test('swap: logs filter by event and address', async () => {
  const ctx = ctxFor('swap');
  const transfers = await getDecodedLogs(ctx, CASES.swap, { event: 'transfer' });
  assert.ok(!('error' in transfers));
  assert.equal(transfers.total, 2);
  const tria = await getDecodedLogs(ctx, CASES.swap, { address: TRIA.toUpperCase().replace('0X', '0x') });
  assert.ok(!('error' in tria));
  assert.equal(tria.total, 1);
});

test('swap: balance changes net to sender sold TRIA for USDT', async () => {
  const out = await getBalanceChanges(ctxFor('swap'), CASES.swap);
  assert.ok(!('error' in out));
  const mine = out.rows.filter((r) => r.address === SENDER).map((r) => [r.asset, r.amount]).sort();
  assert.deepEqual(mine, [['TRIA', '-106358'], ['USDT', '282.770408']]);
  assert.equal(out.gas_fee.payer, SENDER);
  assert.equal(out.gas_fee.eth, '0.000193681594004368');
  assert.ok(out.rows.every((r) => typeof r.usd === 'number'));
  assert.deepEqual(out.flags, []);
});

test('revert: get_transaction decodes the revert reason', async () => {
  const tx = await getTransaction(ctxFor('revert'), CASES.revert);
  assert.ok(!('error' in tx));
  assert.equal(tx.status, 'reverted');
  assert.deepEqual(tx.method?.router_steps, ['V3_SWAP_EXACT_IN', 'UNWRAP_WETH']);
  assert.ok(tx.revert && 'name' in tx.revert);
  assert.equal(tx.revert.name, 'V3TooLittleReceived');
  assert.equal(tx.revert.selector, '0x39d35496');
});

test('revert: no balance changes besides gas, and a flag says so', async () => {
  const out = await getBalanceChanges(ctxFor('revert'), CASES.revert);
  assert.ok(!('error' in out));
  assert.deepEqual(out.rows, []);
  assert.match(out.flags.join(' '), /reverted/);
});

test('no tool output carries a raw 32-byte word', async () => {
  for (const name of Object.keys(CASES) as CaseName[]) {
    const ctx = ctxFor(name);
    const hash = CASES[name];
    const outputs = [await getTransaction(ctx, hash), await getDecodedLogs(ctx, hash), await getBalanceChanges(ctx, hash)];
    const text = JSON.stringify(outputs).replaceAll(hash, '');
    assert.doesNotMatch(text, RAW_WORD, name);
  }
});

test('replay fetcher refuses requests that were not recorded', async () => {
  const ctx = makeContext('ethereum', replayFetcher({}));
  await assert.rejects(getTransaction(ctx, CASES.swap), /No fixture/);
});

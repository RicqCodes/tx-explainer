import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { replayFetcher, type HttpResult } from '../src/chain/http.ts';
import { makeContext } from '../src/tools/context.ts';
import { getCallTrace } from '../src/tools/get-call-trace.ts';
import { getContractInfo } from '../src/tools/get-contract-info.ts';
import { getBalanceChanges } from '../src/tools/get-balance-changes.ts';
import { getDecodedLogs } from '../src/tools/get-decoded-logs.ts';
import { lookupSelector } from '../src/tools/lookup-selector.ts';
import { CASES, type CaseName } from './cases.ts';

const EULER_ATTACKER = '0xebc29199c817dc47ba12e3f86102564d640cbf99';
const EULER = '0x27182842e098f60e3d576794a5bffb0777e025d3';
const ctxFor = (name: CaseName) =>
  makeContext('ethereum', replayFetcher(JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')) as Record<string, HttpResult>));

test('exploit: attacker contract nets about 8.88M DAI and Euler loses 8.9M', async () => {
  const b = await getBalanceChanges(ctxFor('exploit'), CASES.exploit);
  assert.ok(!('error' in b));
  const dai = (addr: string) => b.rows.find((r) => r.address === addr && r.asset === 'DAI');
  assert.equal(dai(EULER_ATTACKER)?.amount, '8877507.348306697267428294');
  assert.equal(dai(EULER)?.amount, '-8904507.348306697267428294');
  assert.equal(dai(EULER)?.label, 'Euler Finance');
});

test('exploit: call trace names the proxied flash loan from the implementation abi', async () => {
  const t = await getCallTrace(ctxFor('exploit'), CASES.exploit);
  assert.ok(!('error' in t));
  assert.equal(t.total_frames, 151);
  const flash = t.entries.find((e) => e.to_label === 'Aave V2 LendingPool');
  assert.equal(flash?.function, 'flashLoan');
  assert.equal(flash?.function_source, 'verified_abi');
});

test('exploit: zooming deeper reaches donateToReserves', async () => {
  const ctx = ctxFor('exploit');
  const names: string[] = [];
  let cursor: string | null = null;
  do {
    const page = await getCallTrace(ctx, CASES.exploit, { max_depth: 12, cursor });
    assert.ok(!('error' in page));
    names.push(...page.entries.map((e) => e.function));
    cursor = page.next_cursor;
  } while (cursor);
  assert.ok(names.includes('donateToReserves'));
});

test('liquidation: LiquidationCall is decoded and the builder payment is labelled', async () => {
  const ctx = ctxFor('liquidation');
  const logs = await getDecodedLogs(ctx, CASES.liquidation, { event: 'LiquidationCall' });
  assert.ok(!('error' in logs));
  assert.equal(logs.total, 1);
  const b = await getBalanceChanges(ctx, CASES.liquidation);
  assert.ok(!('error' in b));
  assert.ok(b.rows.some((r) => r.label === 'block fee recipient (builder)' && r.asset === 'ETH'));
});

test('contract info: verified router, and an unverified contract says so', async () => {
  const router = await getContractInfo(ctxFor('swap'), '0x66a9893cc07d91d95644aedd05d03f95e1dba8af');
  assert.ok('verified' in router);
  assert.equal(router.verified, true);
  assert.equal(router.label, 'Uniswap Universal Router (V4)');
  assert.ok(router.state_changing_functions?.some((f) => f.startsWith('execute(')));
  const attacker = await getContractInfo(ctxFor('exploit'), EULER_ATTACKER);
  assert.ok('verified' in attacker);
  assert.equal(attacker.verified, false);
});

test('lookup_selector rejects malformed input before any request', async () => {
  const r = await lookupSelector(ctxFor('swap'), '0x123');
  assert.ok('error' in r);
});

test('liquidation: Aave events emitted by the proxy decode from the implementation abi, amounts scaled', async () => {
  const ctx = ctxFor('liquidation');
  const logs = await getDecodedLogs(ctx, CASES.liquidation, { event: 'LiquidationCall' });
  assert.ok(!('error' in logs));
  const call = logs.logs[0]!;
  assert.equal(call.source, 'verified_abi');
  assert.equal((call.args?.liquidatedCollateralAmount as { symbol: string }).symbol, 'WBTC');
  assert.equal((call.args?.debtToCover as { symbol: string }).symbol, 'WETH');
  const flash = await getDecodedLogs(ctx, CASES.liquidation, { event: 'FlashLoan' });
  assert.ok(!('error' in flash));
  assert.equal((flash.logs[0]!.args?.amount as { symbol: string }).symbol, 'WETH');
});

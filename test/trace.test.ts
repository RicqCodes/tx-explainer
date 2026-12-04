import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTrace, type Frame, type TraceOpts } from '../src/trace/summarize.ts';
import { nativeMovesFromTrace } from '../src/trace/eth-moves.ts';

const A = '0x00000000000000000000000000000000000000aa';
const B = '0x00000000000000000000000000000000000000bb';
const TOKEN = '0x00000000000000000000000000000000000000cc';
const PROXY = '0x00000000000000000000000000000000000000dd';
const IMPL = '0x00000000000000000000000000000000000000ee';

const transfer = (to: string): Frame => ({ type: 'CALL', from: B, to: TOKEN, input: `0xa9059cbb${to.slice(2).padStart(64, '0')}`, calls: [] });
const balanceOf: Frame = { type: 'STATICCALL', from: B, to: TOKEN, input: '0x70a08231', calls: [] };
const root: Frame = {
  type: 'CALL', from: A, to: B, value: '0xde0b6b3a7640000', input: '0x12345678',
  calls: [
    balanceOf,
    transfer(A), transfer(A), transfer(A),
    { type: 'CALL', from: B, to: PROXY, input: '0xdeadbeef', calls: [
      { type: 'DELEGATECALL', from: PROXY, to: IMPL, input: '0xdeadbeef', error: 'execution reverted', output: '0x', calls: [] },
    ] },
  ],
};

const NAMES: Record<string, string> = { '0xa9059cbb': 'transfer', '0x70a08231': 'balanceOf', '0x12345678': 'swap', '0xdeadbeef': 'doThing' };
const names = (_addr: string, sel: string) => (NAMES[sel] ? { name: NAMES[sel]!, source: 'verified_abi' as const } : { name: sel, source: 'unknown' as const });
const label = (a: string) => (a === TOKEN ? 'USDC' : null);
const opts = (o: Partial<TraceOpts> = {}): TraceOpts => ({ maxDepth: 10, focus: null, includeStatic: false, cursor: 0, pageSize: 40, ...o });

test('hides staticcalls by default and counts them', () => {
  const s = summarizeTrace(root, names, label, opts());
  assert.equal(s.hidden_static, 1);
  assert.ok(!s.entries.some((e) => e.type === 'STATICCALL'));
  assert.equal(summarizeTrace(root, names, label, opts({ includeStatic: true })).hidden_static, 0);
});

test('collapses repeated leaf calls into one entry with a count', () => {
  const s = summarizeTrace(root, names, label, opts());
  const t = s.entries.filter((e) => e.function === 'transfer');
  assert.equal(t.length, 1);
  assert.equal(t[0]!.repeat, 3);
  assert.equal(t[0]!.to_label, 'USDC');
});

test('marks reverted frames and scales call value to ETH', () => {
  const s = summarizeTrace(root, names, label, opts());
  assert.equal(s.entries[0]!.value_eth, '1');
  const bad = s.entries.find((e) => e.type === 'DELEGATECALL');
  assert.equal(bad?.reverted, true);
  assert.equal(bad?.depth, 2);
});

test('max depth hides deeper frames and says how many', () => {
  const s = summarizeTrace(root, names, label, opts({ maxDepth: 1 }));
  assert.equal(s.hidden_deeper, 1);
  assert.ok(s.entries.every((e) => e.depth <= 1));
});

test('focus keeps only frames touching the address', () => {
  const s = summarizeTrace(root, names, label, opts({ focus: PROXY.toUpperCase().replace('0X', '0x') }));
  assert.deepEqual(s.entries.map((e) => e.type), ['CALL', 'DELEGATECALL']);
});

test('pages with a cursor', () => {
  const p1 = summarizeTrace(root, names, label, opts({ pageSize: 2 }));
  assert.equal(p1.entries.length, 2);
  assert.equal(p1.next_cursor, '2');
  const p2 = summarizeTrace(root, names, label, opts({ pageSize: 2, cursor: 2 }));
  assert.equal(p2.next_cursor, null);
});

test('native ETH moves skip reverted subtrees and delegatecalls', () => {
  const tree: Frame = {
    type: 'CALL', from: A, to: B, value: '0x5', input: '0x',
    calls: [
      { type: 'CALL', from: B, to: TOKEN, value: '0x2', input: '0x' },
      { type: 'CALL', from: B, to: PROXY, value: '0x1', input: '0x', error: 'reverted', calls: [{ type: 'CALL', from: PROXY, to: A, value: '0x1', input: '0x' }] },
      { type: 'DELEGATECALL', from: B, to: IMPL, value: '0x5', input: '0x' },
    ],
  };
  assert.deepEqual(nativeMovesFromTrace(tree).map((m) => [m.from, m.to, m.amount]), [[A, B, 5n], [B, TOKEN, 2n]]);
});

test('a reverted top call moves no ETH', () => {
  assert.deepEqual(nativeMovesFromTrace({ type: 'CALL', from: A, to: B, value: '0x5', input: '0x', error: 'reverted' }), []);
});

test('calls with different ETH values do not collapse together', () => {
  const pay = (v: string): Frame => ({ type: 'CALL', from: A, to: B, value: v, input: '0x' });
  const s = summarizeTrace({ type: 'CALL', from: A, to: B, input: '0x12345678', calls: [pay('0x1'), pay('0x1'), pay('0x2')] }, names, label, opts());
  assert.deepEqual(s.entries.slice(1).map((e) => [e.function, e.repeat ?? 1]), [['(plain ETH transfer)', 2], ['(plain ETH transfer)', 1]]);
});

test('precompile calls and empty-calldata calls are named, not looked up', () => {
  const ecrecover = '0x0000000000000000000000000000000000000001';
  const s = summarizeTrace({ type: 'CALL', from: A, to: B, input: '0x12345678', calls: [
    { type: 'STATICCALL', from: B, to: ecrecover, input: '0xabcdef0123' },
    { type: 'DELEGATECALL', from: B, to: IMPL, input: '0x' },
  ] }, (addr, sel) => {
    assert.ok(addr !== ecrecover && addr !== IMPL, `unexpected lookup for ${addr}`);
    return names(addr, sel);
  }, label, opts({ includeStatic: true }));
  assert.deepEqual(s.entries.slice(1).map((e) => e.function), ['(precompile)', '(fallback, no function selector)']);
});

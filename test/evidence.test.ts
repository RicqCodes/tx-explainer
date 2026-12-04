import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReport, type BalanceEvidence } from '../src/agent/evidence.ts';
import type { Report } from '../src/agent/report.ts';

const SENDER = '0x8bb88a3eafd6ba0b6cce254c0c447c4cf5860afe';
const USDT = '0xdac17f958d2ee523a2206206994597c13d831ec7';
const EVIDENCE: BalanceEvidence = {
  rows: [{ address: SENDER, label: null, asset: 'USDT', token_address: USDT, amount: '282.770408', usd: 282.36 }],
  gas_fee: { payer: SENDER, eth: '0.000193681594004368', usd: 0.32 },
};
const report = (movements: Report['movements']): Report => ({ headline: 'h', summary: 's', category: 'swap', movements, suspicious: [], confidence: 'c' });

test('a movement copied from the tool passes, and label and usd come from the tool', () => {
  const r = checkReport(report([{ address: SENDER.toUpperCase().replace('0X', '0x'), label: 'my made-up label', role: null, asset: 'USDT', token_address: USDT, amount: '282.770408', usd: 999 }]), [EVIDENCE]);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.report.movements[0], { address: SENDER, label: null, role: null, asset: 'USDT', token_address: USDT, amount: '282.770408', usd: 282.36 });
});

test('trailing zeros and a plus sign do not count as a mismatch', () => {
  const r = checkReport(report([{ address: SENDER, label: null, role: null, asset: 'USDT', token_address: USDT, amount: '+282.7704080', usd: null }]), [EVIDENCE]);
  assert.deepEqual(r.errors, []);
});

test('an amount that is not in any tool output is rejected', () => {
  const r = checkReport(report([{ address: SENDER, label: null, role: null, asset: 'USDT', token_address: USDT, amount: '282.77', usd: 282.36 }]), [EVIDENCE]);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0]!, /282\.77/);
});

test('the gas fee is accepted as a negative ETH movement with negative usd', () => {
  const r = checkReport(report([{ address: SENDER, label: null, role: null, asset: 'ETH', token_address: null, amount: '-0.000193681594004368', usd: 0.32 }]), [EVIDENCE]);
  assert.deepEqual(r.errors, []);
  assert.equal(r.report.movements[0]!.usd, -0.32);
  assert.equal(r.report.movements[0]!.label, 'gas fee payer');
});

test('movements without any balance-change evidence are rejected', () => {
  const r = checkReport(report([{ address: SENDER, label: null, role: null, asset: 'USDT', token_address: USDT, amount: '282.770408', usd: 1 }]), []);
  assert.match(r.errors[0]!, /get_balance_changes/);
});

test('a report with no movements needs no evidence', () => {
  assert.deepEqual(checkReport(report([]), []).errors, []);
});

test('the agent-written role survives the check, while label and usd come from the tool', () => {
  const r = checkReport(report([{ address: SENDER, label: 'made up', role: 'the person who sold TRIA', asset: 'USDT', token_address: USDT, amount: '282.770408', usd: 1 }]), [EVIDENCE]);
  assert.deepEqual(r.errors, []);
  assert.equal(r.report.movements[0]!.role, 'the person who sold TRIA');
  assert.equal(r.report.movements[0]!.label, null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeRun } from '../eval/grade.ts';
import type { EvalCase } from '../eval/cases.ts';
import type { Report } from '../src/agent/report.ts';

const CASE: EvalCase = {
  name: 'swap',
  chain: 'ethereum',
  hash: '0x09284f4b7da3d455cae066363dbc60bccffe3853f6c1273e9a2036ed9611c9d3',
  category: 'swap',
  mustSay: ['TRIA', 'USDT'],
  mustNotSay: ['liquidat'],
  keyPoints: [],
  movements: [{ address: '0xaa', token_address: '0xt1', amount: '-100', tolerancePct: 1 }],
};
const REPORT: Report = {
  headline: 'Someone sold TRIA for USDT.',
  summary: 'Sold TRIA for USDT.',
  category: 'swap',
  movements: [{ address: '0xaa', label: null, role: null, asset: 'TRIA', token_address: '0xt1', amount: '-100.5', usd: null }],
  suspicious: [],
  confidence: 'high',
};

test('a correct report passes every check', () => {
  const g = gradeRun(CASE, 'report', REPORT);
  assert.equal(g.passed, true, JSON.stringify(g.checks));
});

test('wrong category, a missing phrase and a forbidden phrase each fail', () => {
  const g = gradeRun(CASE, 'report', { ...REPORT, category: 'exploit', summary: 'A liquidation of TRIA.' });
  const failed = g.checks.filter((c) => !c.ok).map((c) => c.name);
  assert.deepEqual(failed, ['category', 'must say /USDT/i', 'must not say /liquidat/i']);
});

test('an amount outside tolerance fails, and a missing report fails outright', () => {
  const off = gradeRun(CASE, 'report', { ...REPORT, movements: [{ ...REPORT.movements[0]!, amount: '-110' }] });
  assert.equal(off.passed, false);
  const none = gradeRun(CASE, 'refusal', null);
  assert.equal(none.passed, false);
  assert.equal(none.checks[0]!.name, 'structured report');
});

test('a case can accept more than one category', () => {
  const g = gradeRun({ ...CASE, category: ['other', 'swap'] }, 'report', { ...REPORT, category: 'other' });
  assert.equal(g.checks.find((c) => c.name === 'category')?.ok, true);
});

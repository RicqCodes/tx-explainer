import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyFigure, partyRows } from '../web/lib/gainloss.ts';
import type { Report } from '../src/agent/report.ts';

type Movement = Report['movements'][number];
const mv = (address: string, amount: string, usd: number | null, asset = 'DAI', label: string | null = null, role: string | null = null): Movement => ({ address, label, role, asset, token_address: null, amount, usd });
const report = (category: Report['category'], movements: Movement[]): Report => ({ headline: '', summary: '', category, movements, suspicious: [], confidence: '' });

const EULER = report('exploit', [
  mv('0xeuler', '-8904507.35', -8806824.9, 'DAI', 'Euler Finance', 'Euler Finance (the victim)'),
  mv('0xattacker', '8877507.35', 8780121.09, 'DAI', null, "attacker's contract"),
  mv('0xaave', '27000', 26703.81, 'DAI', 'Aave V2 aDAI'),
  mv('0xhelper', '135765629', null, 'dDAI'),
  mv('0xpayer', '-0.1108', 176.4, 'ETH', 'gas fee payer'),
]);

test('one row per party, biggest loser first, then biggest gainer', () => {
  const { rows } = partyRows(EULER);
  assert.deepEqual(rows.map((r) => r.name), ['Euler Finance (the victim)', "attacker's contract", 'Aave V2 aDAI']);
  assert.ok(Math.abs(rows[0]!.netUsd + 8806824.9) < 0.01);
});

test('bars are scaled against the biggest total moved, so a fair swap shows small net bars', () => {
  const swap = partyRows(report('swap', [mv('0xw', '-106358', -281.97, 'TRIA'), mv('0xw', '282.77', 282.36, 'USDT'), mv('0xp', '106358', 281.97, 'TRIA'), mv('0xp', '-282.77', -282.36, 'USDT')]));
  assert.equal(swap.rows.length, 2);
  assert.ok(swap.rows.every((r) => r.share < 0.01));
  assert.equal(partyRows(EULER).rows[0]!.share, 1);
});

test('gas is pulled out as one line and unpriced parties are listed separately', () => {
  const { gas, unpriced } = partyRows(EULER);
  assert.deepEqual(gas, { payer: '0xpayer', amount: '0.1108', asset: 'ETH', usd: 176.4 });
  assert.deepEqual(unpriced.map((r) => r.address), ['0xhelper']);
});

test('names fall back from role to label to a plain description', () => {
  const { rows } = partyRows(report('other', [mv('0x0000000000000000000000000000000000000000', '5', 10, 'X'), mv('0xabc', '-5', -10, 'X')]));
  assert.deepEqual(rows.map((r) => r.name).sort(), ['Tokens created or destroyed', 'Unlabelled address']);
});

test('key figure: biggest party loss or gain, or no funds for a failure', () => {
  assert.equal(keyFigure(EULER), '$8.81M lost');
  assert.equal(keyFigure(report('failed', [])), 'No funds moved');
  assert.equal(keyFigure(report('swap', [mv('0xw', '-1', -100, 'A'), mv('0xw', '1', 100, 'B')])), '$100 swapped');
});

test('key figure: only gas moved reads as no funds moved', () => {
  assert.equal(keyFigure(report('exploit', [mv('0xs', '-0.01', -20, 'ETH', 'gas fee payer')])), 'No funds moved');
});

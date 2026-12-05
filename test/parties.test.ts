import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyStatement, moneySplit } from '../web/lib/gainloss.ts';
import { partyKind } from '../web/lib/parties.ts';
import type { Report } from '../src/agent/report.ts';

type Movement = Report['movements'][number];
const mv = (address: string, amount: string, usd: number | null, label: string | null = null, role: string | null = null, asset = 'DAI'): Movement => ({ address, label, role, asset, token_address: null, amount, usd });
const report = (category: Report['category'], movements: Movement[]): Report => ({ headline: 'h', summary: '', category, movements, suspicious: [], confidence: '' });

const EULER = report('exploit', [
  mv('0xeuler', '-8904507', -8806824.9, 'Euler Finance', 'Euler Finance (the victim)'),
  mv('0xattacker', '8877507', 8780121.09, null, "attacker's contract"),
  mv('0xaave', '27000', 26703.81, 'Aave V2 aDAI', 'flash-loan lender'),
]);

test('key statement names the biggest loser and its loss', () => {
  assert.deepEqual(keyStatement(EULER), { label: 'Euler Finance lost', value: '$8.81M', usd: -8806824.9, tone: 'loss' });
  assert.deepEqual(keyStatement(report('failed', [])), { label: 'Funds moved', value: 'None', usd: null, tone: 'neutral' });
  assert.deepEqual(keyStatement(report('swap', [mv('0xw', '-1', -282, 'A'), mv('0xw', '1', 282.36, 'B')])), { label: 'Swapped', value: '$282', usd: 282.36, tone: 'neutral' });
});

test('money split shows each gainer as a share of all gains', () => {
  const split = moneySplit(EULER);
  assert.deepEqual(split.map((s) => s.name), ["attacker's contract", 'flash-loan lender']);
  assert.ok(Math.abs(split[0]!.share - 8780121.09 / (8780121.09 + 26703.81)) < 1e-9);
  assert.deepEqual(moneySplit(report('failed', [])), []);
});

test('party icons follow the role in plain words', () => {
  assert.equal(partyKind('Euler Finance (the victim)', null), 'victim');
  assert.equal(partyKind("attacker's contract", null), 'attacker');
  assert.equal(partyKind('flash-loan lender', 'Aave V2 aDAI'), 'lender');
  assert.equal(partyKind(null, 'Uniswap V3 USDC/WETH 0.05%'), 'pool');
  assert.equal(partyKind('liquidation bot', null), 'bot');
  assert.equal(partyKind(null, 'block fee recipient (builder)'), 'builder');
  assert.equal(partyKind(null, null), 'wallet');
  assert.equal(partyKind('the borrower whose loan was liquidated', null), 'wallet');
  assert.equal(partyKind('the trader, paying the network fee', null), 'wallet');
});

test('roles split into a short name and a description at the first comma', async () => {
  const { splitRole } = await import('../web/lib/parties.ts');
  assert.deepEqual(splitRole('Euler Finance, the victim lending platform'), { short: 'Euler Finance', rest: 'the victim lending platform' });
  assert.deepEqual(splitRole("the attacker's main contract, which keeps the profit"), { short: "The attacker's main contract", rest: 'which keeps the profit' });
  assert.deepEqual(splitRole('the trader'), { short: 'The trader', rest: null });
});

test('a transaction where only gas moved says no funds moved, not a count of zero', () => {
  const takeover = report('exploit', [mv('0xsender', '-0.01', -20, 'gas fee payer', null, 'ETH')]);
  assert.deepEqual(keyStatement(takeover), { label: 'Funds moved', value: 'None', usd: null, tone: 'neutral' });
});

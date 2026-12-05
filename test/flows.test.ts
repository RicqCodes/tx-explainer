import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyFlows, MAX_PER_SIDE } from '../web/lib/flows.ts';
import type { Report } from '../src/agent/report.ts';

type Movement = Report['movements'][number];
const mv = (address: string, usd: number | null, role: string | null = null, label: string | null = null): Movement => ({ address, label, role, asset: 'DAI', token_address: null, amount: String(usd ?? 1), usd });
const report = (movements: Movement[]): Report => ({ headline: '', summary: '', category: 'exploit', movements, suspicious: [], confidence: '' });

const EULER = report([
  mv('0xeuler', -8806824.9, 'Euler Finance, the victim'),
  mv('0xattacker', 8780121.09, "the attacker's contract"),
  mv('0xaave', 26703.81, null, 'Aave V2 aDAI'),
  mv('0xhelper', null),
  mv('0xpayer', -176.4, null, 'gas fee payer'),
]);

test('each loser sends to the gainers in proportion to what each gained', () => {
  const { nodes, links } = moneyFlows(EULER);
  assert.deepEqual(nodes.map((n) => [n.id, n.side]), [['0xeuler', 'loss'], ['0xattacker', 'gain'], ['0xaave', 'gain']]);
  assert.equal(links.length, 2);
  const toAttacker = links.find((l) => l.to === '0xattacker')!;
  assert.equal(toAttacker.from, '0xeuler');
  assert.ok(Math.abs(toAttacker.usd - 8780121.09) < 1);
  assert.ok(Math.abs(links.find((l) => l.to === '0xaave')!.usd - 26703.81) < 1);
});

test('gas and unpriced parties are left out, names come from the party rows', () => {
  const { nodes } = moneyFlows(EULER);
  assert.ok(!nodes.some((n) => n.id === '0xpayer' || n.id === '0xhelper'));
  assert.equal(nodes[0]!.name, 'Euler Finance, the victim');
});

test('no map when nobody lost or nobody gained', () => {
  assert.deepEqual(moneyFlows(report([])), { nodes: [], links: [] });
  assert.deepEqual(moneyFlows(report([mv('0xa', 50), mv('0xb', 20)])), { nodes: [], links: [] });
});

test('keeps the biggest parties on each side and folds the rest into one node', () => {
  const gainers = Array.from({ length: MAX_PER_SIDE + 2 }, (_, i) => mv(`0xg${i}`, 100 - i));
  const { nodes, links } = moneyFlows(report([mv('0xl', -585), ...gainers]));
  const gains = nodes.filter((n) => n.side === 'gain');
  assert.equal(gains.length, MAX_PER_SIDE + 1);
  const others = gains.at(-1)!;
  assert.equal(others.name, '2 others');
  assert.equal(others.usd, (100 - MAX_PER_SIDE) + (100 - MAX_PER_SIDE - 1));
  assert.equal(links.length, MAX_PER_SIDE + 1);
});

test('dust under half a dollar is ignored', () => {
  const { nodes } = moneyFlows(report([mv('0xl', -10), mv('0xg', 10), mv('0xdust', 0.2)]));
  assert.deepEqual(nodes.map((n) => n.id), ['0xl', '0xg']);
});

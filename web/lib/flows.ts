import type { Report } from '../../src/agent/report.ts';
import { partyRows, type PartyRow } from './gainloss.ts';

export const MAX_PER_SIDE = 4;
const MIN_USD = 0.5;

export type Side = 'loss' | 'gain';
export type FlowNode = { id: string; name: string; label: string | null; side: Side; usd: number };
export type FlowLink = { from: string; to: string; usd: number };
export type MoneyFlows = { nodes: FlowNode[]; links: FlowLink[] };

const NONE: MoneyFlows = { nodes: [], links: [] };

function sideNodes(rows: readonly PartyRow[], side: Side): FlowNode[] {
  const picked = rows
    .filter((r) => (side === 'loss' ? r.netUsd <= -MIN_USD : r.netUsd >= MIN_USD))
    .map((r) => ({ id: r.address, name: r.name, label: r.label, side, usd: Math.abs(r.netUsd) }))
    .sort((a, b) => b.usd - a.usd);
  if (picked.length <= MAX_PER_SIDE + 1) return picked;
  const rest = picked.slice(MAX_PER_SIDE);
  const others: FlowNode = { id: `others-${side}`, name: `${rest.length} others`, label: null, side, usd: rest.reduce((s, n) => s + n.usd, 0) };
  return [...picked.slice(0, MAX_PER_SIDE), others];
}

// Net results only, so each loser's loss is shared across the gainers by what each gained.
// This is a reading aid, not a record of the individual transfers.
export function moneyFlows(report: Report): MoneyFlows {
  const { rows } = partyRows(report);
  const losers = sideNodes(rows, 'loss');
  const gainers = sideNodes(rows, 'gain');
  if (losers.length === 0 || gainers.length === 0) return NONE;
  const totalGain = gainers.reduce((s, g) => s + g.usd, 0);
  const links = losers.flatMap((l) => gainers.map((g) => ({ from: l.id, to: g.id, usd: (l.usd * g.usd) / totalGain })));
  return { nodes: [...losers, ...gainers], links };
}

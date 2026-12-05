import type { Report } from '../../src/agent/report.ts';

type Movement = Report['movements'][number];

export type Change = { asset: string; amount: string; usd: number | null };
export type PartyRow = { address: string; name: string; label: string | null; changes: Change[]; netUsd: number; share: number };
export type UnpricedParty = { address: string; name: string; changes: Change[] };
export type Gas = { payer: string; amount: string; asset: string; usd: number | null };

const ZERO = '0x0000000000000000000000000000000000000000';
const GAS_LABEL = 'gas fee payer';

function nameOf(m: Movement): string {
  if (m.role) return m.role;
  if (m.address === ZERO) return 'Tokens created or destroyed';
  return m.label ?? 'Unlabelled address';
}

function byLossThenGain(a: { netUsd: number }, b: { netUsd: number }): number {
  if (a.netUsd < 0 && b.netUsd < 0) return a.netUsd - b.netUsd;
  if (a.netUsd < 0) return -1;
  if (b.netUsd < 0) return 1;
  return b.netUsd - a.netUsd;
}

// One row per party; bars share one scale, the biggest total any party moved.
export function partyRows(report: Report): { rows: PartyRow[]; unpriced: UnpricedParty[]; gas: Gas | null } {
  const gasMove = report.movements.find((m) => m.label === GAS_LABEL) ?? null;
  const gas = gasMove && {
    payer: gasMove.address,
    amount: gasMove.amount.replace(/^[-+]/, ''),
    asset: gasMove.asset,
    usd: gasMove.usd === null ? null : Math.abs(gasMove.usd),
  };
  const parties = new Map<string, Movement[]>();
  for (const m of report.movements) {
    if (m.label === GAS_LABEL) continue;
    parties.set(m.address, [...(parties.get(m.address) ?? []), m]);
  }
  const all = [...parties.entries()].map(([address, ms]) => {
    const priced = ms.filter((m) => m.usd !== null);
    return {
      address,
      name: nameOf(ms.find((m) => m.role) ?? ms[0]!),
      label: ms[0]!.label,
      changes: ms.map((m) => ({ asset: m.asset, amount: m.amount, usd: m.usd })),
      priced: priced.length > 0,
      netUsd: priced.reduce((s, m) => s + m.usd!, 0),
      gross: priced.reduce((s, m) => s + Math.abs(m.usd!), 0),
    };
  });
  const maxGross = Math.max(1e-9, ...all.map((p) => p.gross));
  const rows = all
    .filter((p) => p.priced)
    .map(({ address, name, label, changes, netUsd }) => ({ address, name, label, changes, netUsd, share: Math.abs(netUsd) / maxGross }))
    .sort(byLossThenGain);
  const unpriced = all.filter((p) => !p.priced).map(({ address, name, changes }) => ({ address, name, changes }));
  return { rows, unpriced, gas };
}

const COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
export const WHOLE_USD = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const FIGURE_COMPACT_FROM = 100_000;

export function figureUsd(v: number): string {
  const abs = Math.abs(v);
  return `$${abs >= FIGURE_COMPACT_FROM ? COMPACT.format(abs) : WHOLE_USD.format(abs)}`;
}

export function keyFigure(report: Report): string {
  const real = report.movements.filter((m) => m.label !== GAS_LABEL);
  if (report.category === 'failed' || real.length === 0) return 'No funds moved';
  if (report.category === 'swap') {
    const biggest = Math.max(0, ...real.filter((m) => m.usd !== null).map((m) => Math.abs(m.usd!)));
    if (biggest > 0) return `${figureUsd(biggest)} swapped`;
  }
  const { rows } = partyRows(report);
  const top = [...rows].sort((a, b) => Math.abs(b.netUsd) - Math.abs(a.netUsd))[0];
  if (top && Math.abs(top.netUsd) >= 0.5) return `${figureUsd(top.netUsd)} ${top.netUsd < 0 ? 'lost' : 'gained'}`;
  return `${real.length} balance change${real.length === 1 ? '' : 's'}`;
}

function shortName(r: { name: string; label: string | null }): string {
  const short = r.name.split(', ')[0]!.trim();
  return r.label && short.length > r.label.length ? r.label : short.charAt(0).toUpperCase() + short.slice(1);
}

// usd is the number behind value, so the page can count up to it; null when value is not money.
export type KeyStatement = { label: string; value: string; usd: number | null; tone: 'loss' | 'gain' | 'neutral' };

// The one figure shown large next to the headline.
export function keyStatement(report: Report): KeyStatement {
  const real = report.movements.filter((m) => m.label !== GAS_LABEL);
  if (report.category === 'failed' || real.length === 0) return { label: 'Funds moved', value: 'None', usd: null, tone: 'neutral' };
  if (report.category === 'swap') {
    const biggest = Math.max(0, ...real.filter((m) => m.usd !== null).map((m) => Math.abs(m.usd!)));
    if (biggest > 0) return { label: 'Swapped', value: figureUsd(biggest), usd: biggest, tone: 'neutral' };
  }
  const { rows } = partyRows(report);
  const loser = rows.find((r) => r.netUsd <= -0.5);
  if (loser) return { label: `${shortName(loser)} lost`, value: figureUsd(loser.netUsd), usd: loser.netUsd, tone: 'loss' };
  const gainer = rows.find((r) => r.netUsd >= 0.5);
  if (gainer) return { label: `${shortName(gainer)} gained`, value: figureUsd(gainer.netUsd), usd: gainer.netUsd, tone: 'gain' };
  return { label: 'Balance changes', value: String(real.length), usd: null, tone: 'neutral' };
}

export type SplitPart = { address: string; name: string; usd: number; share: number };

// Where the gains went, as shares of all priced gains.
export function moneySplit(report: Report): SplitPart[] {
  const gainers = partyRows(report).rows.filter((r) => r.netUsd > 0);
  const total = gainers.reduce((s, r) => s + r.netUsd, 0);
  if (total <= 0) return [];
  return gainers.map((r) => ({ address: r.address, name: r.name, usd: r.netUsd, share: r.netUsd / total }));
}

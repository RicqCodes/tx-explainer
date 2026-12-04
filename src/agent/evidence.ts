import type { Report } from './report.ts';

export type BalanceRow = { address: string; label: string | null; asset: string; token_address: string | null; amount: string; usd: number | null };
export type BalanceEvidence = { rows: BalanceRow[]; gas_fee: { payer: string; eth: string; usd: number | null } };
export type Checked = { report: Report; errors: string[] };

type Movement = Report['movements'][number];

// Compares decimal strings exactly, ignoring a leading plus and trailing zeros.
export function normalizeAmount(s: string): string {
  const t = s.trim().replace(/^\+/, '');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return t;
  const [int, frac = ''] = t.split('.') as [string, string?];
  const f = frac.replace(/0+$/, '');
  const out = f ? `${int}.${f}` : int;
  return out === '-0' ? '0' : out;
}

export function isBalanceEvidence(v: unknown): v is BalanceEvidence {
  const o = v as BalanceEvidence | null;
  return Boolean(o && Array.isArray(o.rows) && o.gas_fee && typeof o.gas_fee.payer === 'string');
}

function match(m: Movement, evidence: readonly BalanceEvidence[]): Movement | null {
  const address = m.address.toLowerCase();
  const amount = normalizeAmount(m.amount);
  const token = m.token_address?.toLowerCase() ?? null;
  for (const e of evidence) {
    const row = e.rows.find(
      (r) => r.address === address && normalizeAmount(r.amount) === amount && r.token_address === token,
    );
    if (row) return { address, label: row.label, asset: row.asset, token_address: row.token_address, amount: m.amount, usd: row.usd };
    if (e.gas_fee.payer === address && token === null && amount === normalizeAmount(`-${e.gas_fee.eth}`)) {
      return { address, label: 'gas fee payer', asset: m.asset, token_address: null, amount: m.amount, usd: e.gas_fee.usd === null ? null : -e.gas_fee.usd };
    }
  }
  return null;
}

// Every amount in the report must be one a tool produced; labels and USD come from the tool, not the model.
export function checkReport(report: Report, evidence: readonly BalanceEvidence[]): Checked {
  if (report.movements.length > 0 && evidence.length === 0) {
    return { report, errors: ['Report lists movements but get_balance_changes was not called. Call it, then copy rows from it.'] };
  }
  const checked = report.movements.map((m) => ({ m, hit: match(m, evidence) }));
  const errors = checked
    .filter((c) => !c.hit)
    .map(({ m }) => `Movement ${m.address} ${m.amount} ${m.asset} does not match any get_balance_changes row or the gas fee. Copy amounts exactly.`);
  return { report: { ...report, movements: checked.map((c) => c.hit ?? c.m) }, errors };
}

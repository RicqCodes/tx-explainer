import { z } from 'zod';

export const CATEGORIES = ['swap', 'liquidation', 'exploit', 'failed', 'transfer', 'other'] as const;

export const MOVEMENT_SCHEMA = z.strictObject({
  address: z.string(),
  label: z.string().nullable(),
  role: z.string().nullable().describe('Who this is in plain words for a non-expert, e.g. "attacker\'s contract", "Euler Finance (the victim)", "flash-loan lender"; null if unclear'),
  asset: z.string(),
  token_address: z.string().nullable().describe('Token contract address, null for the chain native coin (ETH, BNB, POL)'),
  amount: z.string().describe('Signed, already scaled, copied from get_balance_changes'),
  usd: z.number().nullable(),
});

export const REPORT_SCHEMA = z.strictObject({
  headline: z.string().describe('One plain sentence, under 15 words, for someone who does not know crypto: what happened and who gained or lost'),
  summary: z.string().describe('Plain-English paragraph: what happened and why it matters'),
  category: z.enum(CATEGORIES),
  movements: z
    .array(MOVEMENT_SCHEMA)
    .describe('Who moved what: net changes that matter, from get_balance_changes'),
  suspicious: z.array(z.string()).describe('Anything unusual, with the evidence; empty if nothing'),
  confidence: z.string().describe('How sure, and what was not checked'),
});

export type Report = z.infer<typeof REPORT_SCHEMA>;

export function renderReport(r: Report): string {
  const rows = r.movements.map((m) => {
    const who = m.label ? `${m.label.slice(0, 22)} ${short(m.address)}` : short(m.address);
    const usd = m.usd === null ? '' : `  (${formatUsd(m.usd)})`;
    return `  ${who.padEnd(34)} ${m.amount.padStart(22)} ${m.asset}${usd}`;
  });
  return [
    r.headline,
    '',
    `Category: ${r.category}`,
    '',
    wrap(r.summary),
    '',
    'Who moved what:',
    ...(rows.length ? rows : ['  (no balance changes)']),
    '',
    `Suspicious: ${r.suspicious.length ? '' : 'nothing found'}`,
    ...r.suspicious.map((s) => `  - ${s}`),
    '',
    `Confidence: ${r.confidence}`,
  ].join('\n');
}

export function formatUsd(v: number): string {
  const abs = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v < 0 ? '-' : ''}$${abs}`;
}

const short = (a: string) => (a.length === 42 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

function wrap(text: string, width = 88): string {
  return text
    .split(/\s+/)
    .reduce<string[]>((lines, word) => {
      const last = lines.at(-1) ?? '';
      return last && (last + ' ' + word).length > width ? [...lines, word] : [...lines.slice(0, -1), last ? `${last} ${word}` : word];
    }, [])
    .join('\n');
}

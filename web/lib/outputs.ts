import { z } from 'zod';
import { displayAmount, shortHex } from './format.ts';

const party = z.looseObject({ address: z.string(), label: z.string().nullable().optional() });

const TX = z.looseObject({
  status: z.string(),
  block: z.number(),
  timestamp: z.string(),
  from: party,
  to: z.looseObject({ address: z.string(), label: z.string().nullable(), contract_name: z.string().nullable().optional(), verified: z.boolean().optional() }).nullable(),
  value_eth: z.string(),
  gas_fee_eth: z.string(),
  method: z.looseObject({ name: z.string(), source: z.string(), router_steps: z.array(z.string()).optional() }).nullable(),
  revert: z.looseObject({ name: z.string().optional(), error: z.string().optional(), source: z.string().optional() }).nullable(),
  log_count: z.number(),
});

const LOGS = z.looseObject({
  total: z.number(),
  logs: z.array(z.looseObject({ index: z.number(), address: z.string(), label: z.string().nullable(), event: z.string(), source: z.string(), args: z.record(z.string(), z.unknown()).nullable() })),
  next_cursor: z.string().nullable(),
});

const BALANCES = z.looseObject({
  rows: z.array(z.looseObject({ address: z.string(), label: z.string().nullable(), asset: z.string(), amount: z.string(), usd: z.number().nullable() })),
  gas_fee: z.looseObject({ payer: z.string(), eth: z.string(), usd: z.number().nullable() }),
  flags: z.array(z.string()),
});

const TRACE = z.looseObject({
  total_frames: z.number(),
  hidden_static: z.number(),
  hidden_deeper: z.number(),
  matching: z.number(),
  entries: z.array(z.looseObject({
    path: z.string(), depth: z.number(), type: z.string(), from: z.string(), to: z.string().nullable(), to_label: z.string().nullable(),
    function: z.string(), function_source: z.string(), value_eth: z.string().nullable(), reverted: z.boolean(), repeat: z.number().optional(), error: z.string().optional(),
  })),
  next_cursor: z.string().nullable(),
});

const CONTRACT = z.looseObject({
  address: z.string(),
  label: z.string().nullable(),
  is_contract: z.boolean(),
  verified: z.boolean().optional(),
  name: z.string().nullable().optional(),
  proxy: z.looseObject({ kind: z.string(), implementation: z.string(), implementation_name: z.string().nullable().optional() }).nullable().optional(),
  state_changing_functions: z.array(z.string()).optional(),
  source: z.unknown().optional(),
});

const SELECTOR = z.looseObject({ selector: z.string(), kind: z.string(), candidates: z.array(z.string()) });

export type TxOut = z.infer<typeof TX>;
export type LogsOut = z.infer<typeof LOGS>;
export type BalancesOut = z.infer<typeof BALANCES>;
export type TraceOut = z.infer<typeof TRACE>;
export type ContractOut = z.infer<typeof CONTRACT>;
export type SelectorOut = z.infer<typeof SELECTOR>;

export type ParsedOutput =
  | { kind: 'tx'; data: TxOut }
  | { kind: 'logs'; data: LogsOut }
  | { kind: 'balances'; data: BalancesOut }
  | { kind: 'trace'; data: TraceOut }
  | { kind: 'contract'; data: ContractOut }
  | { kind: 'selector'; data: SelectorOut }
  | { kind: 'raw'; text: string };

const PARSERS = {
  get_transaction: ['tx', TX],
  get_decoded_logs: ['logs', LOGS],
  get_balance_changes: ['balances', BALANCES],
  get_call_trace: ['trace', TRACE],
  get_contract_info: ['contract', CONTRACT],
  lookup_selector: ['selector', SELECTOR],
} as const;

// Outputs are recorded strings: cut ones, errors and unknown shapes fall back to raw text.
export function parseToolOutput(tool: string, raw: string): ParsedOutput {
  const entry = PARSERS[tool as keyof typeof PARSERS];
  if (!entry) return { kind: 'raw', text: raw };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { kind: 'raw', text: raw };
  }
  const [kind, schema] = entry;
  const parsed = schema.safeParse(json);
  return parsed.success ? ({ kind, data: parsed.data } as ParsedOutput) : { kind: 'raw', text: raw };
}

export function argText(v: unknown): string {
  if (v && typeof v === 'object' && 'amount' in v && 'symbol' in v) {
    const a = v as { amount: string; symbol: string };
    return `${a.amount === 'unlimited' ? 'unlimited' : displayAmount(a.amount, 4).replace(/^\+/, '')} ${a.symbol}`;
  }
  if (typeof v === 'string') return /^0x[0-9a-f]{40}$/i.test(v) ? shortHex(v) : v;
  if (v === null || v === undefined) return '';
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function describeTx(d: TxOut): string {
  const outcome = d.status === 'success' ? 'Succeeded' : `Failed${d.revert?.name ? ` with ${d.revert.name}` : ''}`;
  const named = d.to ? d.to.label ?? d.to.contract_name ?? null : null;
  const where = !d.to ? 'a new contract' : named ?? (d.to.verified ? 'a verified contract' : 'an unverified contract');
  if (!d.method || d.method.source === 'none') return `${outcome}. It sent ${d.value_eth} ETH to ${where}.`;
  const fn = d.method.source === 'unknown' || d.method.name === 'unknown' ? 'an unknown function' : d.method.name;
  return `${outcome}. It called ${fn} on ${where} and produced ${plural(d.log_count, 'event')}.`;
}

function describeLogs(d: LogsOut): string {
  const counts = new Map<string, number>();
  for (const l of d.logs) counts.set(l.event, (counts.get(l.event) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e, n]) => (n > 1 ? `${e} ×${n}` : e));
  return `${plural(d.total, 'event')}${top.length ? `, mostly ${top.join(', ')}` : ''}.`;
}

// A plain sentence per tool result, built from the recorded output rather than the terse log line.
export function describeOutput(tool: string, raw: string, fallback: string): string {
  const parsed = parseToolOutput(tool, raw);
  switch (parsed.kind) {
    case 'tx': return describeTx(parsed.data);
    case 'logs': return describeLogs(parsed.data);
    case 'balances': {
      const assets = new Set(parsed.data.rows.map((r) => r.asset)).size;
      return `${plural(parsed.data.rows.length, 'balance')} changed, across ${plural(assets, 'token')}.`;
    }
    case 'trace': return `${plural(parsed.data.total_frames, 'internal call')} in total; ${parsed.data.matching} shown here.`;
    case 'contract': {
      const d = parsed.data;
      if (!d.is_contract) return 'Not a contract: nothing is deployed at this address.';
      const name = capital(d.label ?? d.name ?? 'an unnamed contract');
      return `${name}, ${d.verified ? 'with verified source' : 'with no verified source'}${d.proxy ? ', behind a proxy' : ''}.`;
    }
    case 'selector': return parsed.data.candidates[0] ? `Best guess: ${parsed.data.candidates[0]}.` : 'No known name for this code.';
    case 'raw': return fallback;
  }
}

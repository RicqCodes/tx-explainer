import { z } from 'zod';
import { CHAIN_NAMES } from '../chain/config.ts';
import type { ToolContext } from '../tools/context.ts';
import { getTransaction } from '../tools/get-transaction.ts';
import { getDecodedLogs } from '../tools/get-decoded-logs.ts';
import { getBalanceChanges } from '../tools/get-balance-changes.ts';
import { getCallTrace } from '../tools/get-call-trace.ts';
import { getContractInfo } from '../tools/get-contract-info.ts';
import { lookupSelector } from '../tools/lookup-selector.ts';
import { REPORT_SCHEMA } from './report.ts';
import type { ToolDef } from './model.ts';

const HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const chain = z.enum(CHAIN_NAMES as [string, ...string[]]).describe('Chain name');
const hash = z.string().describe('Transaction hash, 0x + 64 hex chars');

type Spec<S extends z.ZodType> = {
  name: string;
  description: string;
  schema: S;
  run: (ctx: ToolContext, input: z.infer<S>) => Promise<unknown>;
  summarize: (output: unknown) => string;
};

const spec = <S extends z.ZodType>(s: Spec<S>) => s as unknown as Spec<z.ZodType>;

function requireHash(h: string) {
  if (!HASH_RE.test(h)) throw new Error('hash must be 0x followed by 64 hex characters');
}

export const TOOLS: readonly Spec<z.ZodType>[] = [
  spec({
    name: 'get_transaction',
    description: 'Transaction overview: status, block time, sender and target (labelled), decoded method call, decoded revert reason if it failed, gas fee, log count. Call this first.',
    schema: z.strictObject({ chain, hash }),
    run: (ctx, i) => (requireHash(i.hash), getTransaction(ctx, i.hash)),
    summarize: (o) => {
      const t = o as { status?: string; method?: { name?: string } | null; log_count?: number; revert?: { name?: string } | null; error?: string };
      if (t.error) return t.error;
      return `${t.status}, ${t.method?.name ?? 'no call'}, ${t.log_count} logs${t.revert?.name ? `, revert ${t.revert.name}` : ''}`;
    },
  }),
  spec({
    name: 'get_decoded_logs',
    description: 'Decoded event logs of the transaction, amounts already scaled by token decimals. Optional filters by emitting address or event name. Paged: pass next_cursor to continue.',
    schema: z.strictObject({
      chain,
      hash,
      address: z.string().nullable().describe('Only logs emitted by this contract, or null'),
      event: z.string().nullable().describe('Only events with this name, e.g. Transfer, or null'),
      cursor: z.string().nullable().describe('next_cursor from a previous page, or null'),
    }),
    run: (ctx, i) => {
      requireHash(i.hash);
      if (i.address && !ADDRESS_RE.test(i.address)) throw new Error('address must be 0x followed by 40 hex characters');
      return getDecodedLogs(ctx, i.hash, i);
    },
    summarize: (o) => {
      const r = o as { total?: number; logs?: { event: string }[]; error?: string };
      if (r.error) return r.error;
      const counts = new Map<string, number>();
      for (const l of r.logs ?? []) counts.set(l.event, (counts.get(l.event) ?? 0) + 1);
      return `${r.total} logs${counts.size ? `: ${[...counts].map(([e, n]) => `${e} x${n}`).join(', ')}` : ''}`;
    },
  }),
  spec({
    name: 'get_balance_changes',
    description: 'Net balance change per address per asset (native coin and ERC-20) with USD at block time, plus the gas fee. Use this before reading individual hops.',
    schema: z.strictObject({ chain, hash }),
    run: (ctx, i) => (requireHash(i.hash), getBalanceChanges(ctx, i.hash)),
    summarize: (o) => {
      const r = o as { rows?: { asset: string }[]; flags?: string[]; error?: string };
      if (r.error) return r.error;
      return `${r.rows?.length ?? 0} balance changes in ${new Set(r.rows?.map((x) => x.asset)).size} assets, ${r.flags?.length ?? 0} flags`;
    },
  }),
  spec({
    name: 'get_call_trace',
    description: 'Collapsed call tree: who called which contract and function, ETH value, reverted frames. Staticcalls hidden unless include_static. Use max_depth (default 4) and focus_address to zoom in; paged with cursor.',
    schema: z.strictObject({
      chain,
      hash,
      max_depth: z.number().nullable().describe('Deepest call level to show (whole number), root is 0; null for 4'),
      focus_address: z.string().nullable().describe('Only frames from or to this address, or null'),
      include_static: z.boolean().nullable().describe('Show read-only staticcalls; null for false'),
      cursor: z.string().nullable().describe('next_cursor from a previous page, or null'),
    }),
    run: (ctx, i) => {
      requireHash(i.hash);
      if (i.focus_address && !ADDRESS_RE.test(i.focus_address)) throw new Error('focus_address must be 0x followed by 40 hex characters');
      if (i.max_depth !== null && (!Number.isInteger(i.max_depth) || i.max_depth < 0 || i.max_depth > 64)) throw new Error('max_depth must be a whole number from 0 to 64');
      return getCallTrace(ctx, i.hash, i);
    },
    summarize: (o) => {
      const r = o as { total_frames?: number; matching?: number; hidden_static?: number; entries?: { reverted: boolean }[]; error?: string };
      if (r.error) return r.error;
      const reverted = r.entries?.filter((e) => e.reverted).length ?? 0;
      return `${r.total_frames} frames, ${r.matching} shown, ${r.hidden_static} static hidden${reverted ? `, ${reverted} reverted` : ''}`;
    },
  }),
  spec({
    name: 'get_contract_info',
    description: 'What a contract is: label, verified name, proxy and implementation, state-changing functions. Pass function_name to get that function\'s verified source.',
    schema: z.strictObject({
      chain,
      address: z.string().describe('Contract address'),
      function_name: z.string().nullable().describe('Return this function\'s source, or null'),
    }),
    run: (ctx, i) => {
      if (!ADDRESS_RE.test(i.address)) throw new Error('address must be 0x followed by 40 hex characters');
      return getContractInfo(ctx, i.address, i.function_name);
    },
    summarize: (o) => {
      const r = o as { is_contract?: boolean; name?: string | null; label?: string | null; verified?: boolean; proxy?: { implementation_name?: string | null } | null; error?: string };
      if (r.error) return r.error;
      if (!r.is_contract) return 'not a contract';
      const what = r.label ?? r.name ?? 'unnamed contract';
      return `${what}, ${r.verified ? 'verified' : 'unverified'}${r.proxy ? `, proxy to ${r.proxy.implementation_name ?? 'unverified implementation'}` : ''}`;
    },
  }),
  spec({
    name: 'lookup_selector',
    description: 'Guess a function signature from a 4-byte selector, or an event signature from a 32-byte topic. Use only when no verified ABI decoded it.',
    schema: z.strictObject({ chain, selector: z.string().describe('0x + 8 hex (function) or 0x + 64 hex (event)') }),
    run: (ctx, i) => lookupSelector(ctx, i.selector),
    summarize: (o) => {
      const r = o as { candidates?: string[]; error?: string };
      if (r.error) return r.error;
      return r.candidates?.length ? `${r.candidates.length} candidates, first ${r.candidates[0]}` : 'no match';
    },
  }),
];

export const SUBMIT_REPORT = 'submit_report';

function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

export function toolDefs(): ToolDef[] {
  return [
    ...TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: jsonSchema(t.schema) })),
    {
      name: SUBMIT_REPORT,
      description: 'Submit the final report. Call exactly once, when done investigating. Every amount must come from a tool result.',
      inputSchema: jsonSchema(REPORT_SCHEMA),
    },
  ];
}

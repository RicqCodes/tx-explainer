import { toFunctionSelector, type AbiFunction } from 'viem';
import { labelFor } from '../labels/index.ts';
import { cleanText } from '../decode/format.ts';
import { isPrecompile, selectorOf, summarizeTrace, type Frame, type NameInfo } from '../trace/summarize.ts';
import { mapLimit } from '../chain/limit.ts';
import type { ToolContext } from './context.ts';
import { fetchTrace } from './fetch-trace.ts';

export const TRACE_PAGE_SIZE = 40;
export const DEFAULT_TRACE_DEPTH = 4;

export type TraceArgs = { max_depth?: number | null; focus_address?: string | null; include_static?: boolean | null; cursor?: string | null };

const LOOKUP_CONCURRENCY = 4;

function collectCalls(f: Frame, includeStatic: boolean, out: Map<string, Set<string>>): Map<string, Set<string>> {
  if (f.type === 'STATICCALL' && !includeStatic) return out;
  const sel = selectorOf(f.input);
  if (f.to && sel && !f.type.startsWith('CREATE') && !isPrecompile(f.to)) {
    const to = f.to.toLowerCase();
    out.set(to, (out.get(to) ?? new Set()).add(sel));
  }
  for (const c of f.calls ?? []) collectCalls(c, includeStatic, out);
  return out;
}

// Bounded concurrency: explorers rate-limit, and a throttled lookup silently degrades names.
async function resolveNames(ctx: ToolContext, root: Frame, includeStatic: boolean): Promise<Map<string, NameInfo>> {
  const calls = collectCalls(root, includeStatic, new Map());
  const abis = new Map(await mapLimit([...calls.keys()], LOOKUP_CONCURRENCY, async (a) => [a, await ctx.abiOf(a)] as const));
  const unresolved = new Set([...calls].flatMap(([address, sels]) => {
    const fns = (abis.get(address)?.abi ?? []).filter((i): i is AbiFunction => i.type === 'function');
    return [...sels].filter((s) => !fns.some((f) => toFunctionSelector(f) === s));
  }));
  const guesses = new Map(await mapLimit([...unresolved], LOOKUP_CONCURRENCY, async (s) => [s, (await ctx.lookup(s, 'function'))[0] ?? null] as const));
  const names = new Map<string, NameInfo>();
  for (const [address, sels] of calls) {
    const fns = (abis.get(address)?.abi ?? []).filter((i): i is AbiFunction => i.type === 'function');
    for (const sel of sels) {
      const verified = fns.find((f) => toFunctionSelector(f) === sel);
      const guess = guesses.get(sel);
      names.set(`${address}|${sel}`, verified
        ? { name: cleanText(verified.name), source: 'verified_abi' }
        : guess
          ? { name: cleanText(guess.split('(')[0]!), source: '4byte_guess' }
          : { name: sel, source: 'unknown' });
    }
  }
  return names;
}

export async function getCallTrace(ctx: ToolContext, hash: string, args: TraceArgs = {}) {
  let root: Frame;
  try {
    root = await fetchTrace(ctx, hash);
  } catch (err) {
    return { error: `call trace unavailable: ${cleanText((err as Error).message, 160)}` };
  }
  const names = await resolveNames(ctx, root, args.include_static ?? false);
  const summary = summarizeTrace(
    root,
    (address, sel) => names.get(`${address}|${sel}`) ?? { name: sel, source: 'unknown' },
    (a) => labelFor(ctx.chain, a),
    {
      maxDepth: args.max_depth ?? DEFAULT_TRACE_DEPTH,
      focus: args.focus_address ?? null,
      includeStatic: args.include_static ?? false,
      cursor: Number(args.cursor ?? 0) || 0,
      pageSize: TRACE_PAGE_SIZE,
    },
  );
  return { ...summary, note: 'function_source 4byte_guess means the name is a guess from the selector database' };
}

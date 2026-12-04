import { formatEther } from 'viem';
import { cleanText } from '../decode/format.ts';

// geth callTracer frame shape.
export type Frame = {
  type: string;
  from: string;
  to?: string;
  value?: string;
  input: string;
  output?: string;
  error?: string;
  revertReason?: string;
  calls?: Frame[];
};

export type NameInfo = { name: string; source: 'verified_abi' | '4byte_guess' | 'unknown' | 'none' };
export type NameResolver = (address: string, selector: string) => NameInfo;
export type TraceOpts = { maxDepth: number; focus: string | null; includeStatic: boolean; cursor: number; pageSize: number };

export type TraceEntry = {
  path: string;
  depth: number;
  type: string;
  from: string;
  to: string | null;
  to_label: string | null;
  function: string;
  function_source: NameInfo['source'];
  value_eth: string | null;
  reverted: boolean;
  error?: string;
  repeat?: number;
};

export type TraceSummary = {
  total_frames: number;
  hidden_static: number;
  hidden_deeper: number;
  matching: number;
  entries: TraceEntry[];
  next_cursor: string | null;
};

export const selectorOf = (input: string): string | null => (input && input.length >= 10 ? input.slice(0, 10).toLowerCase() : null);

// Ethereum precompiles live at 0x01..0x11 (ecrecover through the BLS12-381 set).
const LAST_PRECOMPILE = 0x11n;
export const isPrecompile = (address: string): boolean => BigInt(address) > 0n && BigInt(address) <= LAST_PRECOMPILE;

export function countFrames(f: Frame): number {
  return 1 + (f.calls ?? []).reduce((n, c) => n + countFrames(c), 0);
}

// A proxy's own ABI rarely has the function; the delegatecall under it names it properly.
function viaImplementation(f: Frame, selector: string, own: NameInfo, names: NameResolver): NameInfo {
  if (own.source === 'verified_abi') return own;
  const impl = (f.calls ?? []).find((c) => c.type === 'DELEGATECALL' && c.to && selectorOf(c.input) === selector);
  const viaImpl = impl?.to ? names(impl.to.toLowerCase(), selector) : null;
  return viaImpl?.source === 'verified_abi' ? viaImpl : own;
}

function entryFor(f: Frame, depth: number, path: string, names: NameResolver, label: (a: string) => string | null): TraceEntry {
  const to = f.to?.toLowerCase() ?? null;
  const selector = selectorOf(f.input);
  const value = f.value ? BigInt(f.value) : 0n;
  const fn: NameInfo = f.type.startsWith('CREATE')
    ? { name: '(contract creation)', source: 'none' }
    : to && isPrecompile(to)
      ? { name: '(precompile)', source: 'none' }
      : selector && to
        ? viaImplementation(f, selector, names(to, selector), names)
        : { name: f.type === 'CALL' && value > 0n ? '(plain ETH transfer)' : '(fallback, no function selector)', source: 'none' };
  return {
    path,
    depth,
    type: f.type,
    from: f.from.toLowerCase(),
    to,
    to_label: to ? label(to) : null,
    function: fn.name,
    function_source: fn.source,
    value_eth: value > 0n ? formatEther(value) : null,
    reverted: Boolean(f.error),
    ...(f.error ? { error: cleanText(f.revertReason || f.error, 120) } : {}),
  };
}

const sameCall = (a: TraceEntry, b: TraceEntry) =>
  a.type === b.type && a.to === b.to && a.function === b.function && a.reverted === b.reverted && a.from === b.from && a.value_eth === b.value_eth;

export function summarizeTrace(root: Frame, names: NameResolver, label: (a: string) => string | null, opts: TraceOpts): TraceSummary {
  let hiddenStatic = 0;
  let hiddenDeeper = 0;

  const visit = (f: Frame, depth: number, path: string): TraceEntry[] => {
    const groups: TraceEntry[][] = [];
    (f.calls ?? []).forEach((child, i) => {
      if (child.type === 'STATICCALL' && !opts.includeStatic) {
        hiddenStatic += countFrames(child);
        return;
      }
      if (depth + 1 > opts.maxDepth) {
        hiddenDeeper += countFrames(child);
        return;
      }
      const sub = visit(child, depth + 1, `${path}.${i}`);
      const prev = groups.at(-1);
      // Repeated leaf calls ("transfer x14 on USDC") collapse into one entry.
      if (prev && prev.length === 1 && sub.length === 1 && sameCall(prev[0]!, sub[0]!)) {
        groups[groups.length - 1] = [{ ...prev[0]!, repeat: (prev[0]!.repeat ?? 1) + 1 }];
        return;
      }
      groups.push(sub);
    });
    return [entryFor(f, depth, path, names, label), ...groups.flat()];
  };

  const all = visit(root, 0, '0');
  const focus = opts.focus?.toLowerCase() ?? null;
  const matching = focus ? all.filter((e) => e.from === focus || e.to === focus) : all;
  const entries = matching.slice(opts.cursor, opts.cursor + opts.pageSize);
  const end = opts.cursor + opts.pageSize;
  return {
    total_frames: countFrames(root),
    hidden_static: hiddenStatic,
    hidden_deeper: hiddenDeeper,
    matching: matching.length,
    entries,
    next_cursor: end < matching.length ? String(end) : null,
  };
}

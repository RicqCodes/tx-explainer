import type { ToolContext } from './context.ts';

const MAX_CANDIDATES = 5;

export async function lookupSelector(ctx: ToolContext, selector: string) {
  const s = selector.toLowerCase();
  const kind = s.length === 10 ? 'function' : s.length === 66 ? 'event' : null;
  if (!kind || !/^0x[0-9a-f]+$/.test(s)) return { error: 'selector must be a 4-byte function selector (0x + 8 hex) or a 32-byte event topic (0x + 64 hex)' };
  const candidates = await ctx.lookup(s, kind);
  return {
    selector: s,
    kind,
    candidates: candidates.slice(0, MAX_CANDIDATES),
    note: candidates.length ? 'Guesses from a public signature database, verified-contract matches first. Collisions happen; a verified ABI beats this.' : 'No known signature.',
  };
}

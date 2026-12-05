export type ReplayIndexEntry = { name: string; hash: string };
export type Lookup = { kind: 'found'; name: string } | { kind: 'empty' } | { kind: 'invalid' } | { kind: 'unknown' };

// A bare hash, or an explorer link ending in /tx/<hash>.
const HASH_INPUT = /^(?:https?:\/\/\S*?\/tx\/)?(0x[0-9a-fA-F]{64})\/?$/;

// Live runs are off, so a pasted hash can only open a replay that was already recorded.
export function findReplay(input: string, index: readonly ReplayIndexEntry[]): Lookup {
  const text = input.trim();
  if (!text) return { kind: 'empty' };
  const m = HASH_INPUT.exec(text);
  if (!m) return { kind: 'invalid' };
  const hash = m[1]!.toLowerCase();
  const hit = index.find((e) => e.hash.toLowerCase() === hash);
  return hit ? { kind: 'found', name: hit.name } : { kind: 'unknown' };
}

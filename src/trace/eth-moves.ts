import { NATIVE, type Movement } from '../balances/net.ts';
import type { Frame } from './summarize.ts';

const MOVES_VALUE = new Set(['CALL', 'CREATE', 'CREATE2', 'SELFDESTRUCT']);

// A reverted frame undoes everything under it, so its whole subtree moves nothing.
export function nativeMovesFromTrace(root: Frame): Movement[] {
  if (root.error) return [];
  const value = root.value ? BigInt(root.value) : 0n;
  const own: Movement[] = MOVES_VALUE.has(root.type) && value > 0n && root.to
    ? [{ asset: NATIVE, from: root.from.toLowerCase(), to: root.to.toLowerCase(), amount: value }]
    : [];
  return [...own, ...(root.calls ?? []).flatMap(nativeMovesFromTrace)];
}

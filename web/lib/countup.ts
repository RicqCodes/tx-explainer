import { FIGURE_COMPACT_FROM, WHOLE_USD, figureUsd } from './gainloss.ts';
import { displayUsd } from './format.ts';

// Below this a party's net shows cents, e.g. a $11.81 liquidation penalty.
export const SMALL_USD = 100;

const UNITS = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
] as const;
const IN_UNIT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

// The big figure part-way through counting up. It keeps the final unit (M, B) the whole
// way so the text does not change shape, and lands exactly on figureUsd at k = 1.
export function figureAt(usd: number, k: number): string {
  if (k >= 1) return figureUsd(usd);
  const abs = Math.abs(usd);
  const now = abs * Math.max(0, k);
  if (abs < FIGURE_COMPACT_FROM) return `$${WHOLE_USD.format(now)}`;
  const [size, suffix] = UNITS.find(([s]) => abs >= s) ?? UNITS[UNITS.length - 1];
  return `$${IN_UNIT.format(now / size)}${suffix}`;
}

// A party's net change, unsigned; small amounts keep their cents.
export function netAt(usd: number, k: number): string {
  const abs = Math.abs(usd);
  if (abs < SMALL_USD) return displayUsd(abs * Math.min(1, Math.max(0, k)));
  return figureAt(abs, k);
}

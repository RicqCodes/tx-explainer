import { formatUnits } from 'viem';

export function scaleAmount(raw: bigint, decimals: number): string {
  return formatUnits(raw, decimals);
}

export function toUsd(amount: string, price: number | null): number | null {
  if (price === null) return null;
  return Math.round(Number(amount) * price * 100) / 100;
}

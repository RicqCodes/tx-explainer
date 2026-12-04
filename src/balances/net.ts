export const NATIVE = 'native';

export type Movement = { asset: string; from: string; to: string; amount: bigint };
export type Delta = { address: string; asset: string; delta: bigint };

export function netMovements(movements: readonly Movement[]): Delta[] {
  const totals = new Map<string, bigint>();
  const bump = (address: string, asset: string, by: bigint) => {
    const key = `${address.toLowerCase()}|${asset.toLowerCase()}`;
    totals.set(key, (totals.get(key) ?? 0n) + by);
  };
  for (const m of movements) {
    bump(m.from, m.asset, -m.amount);
    bump(m.to, m.asset, m.amount);
  }
  return [...totals.entries()]
    .filter(([, delta]) => delta !== 0n)
    .map(([key, delta]) => {
      const [address, asset] = key.split('|') as [string, string];
      return { address, asset, delta };
    })
    .sort((a, b) => a.address.localeCompare(b.address) || a.asset.localeCompare(b.asset));
}

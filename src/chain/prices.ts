import type { Fetcher } from './http.ts';

const LLAMA = 'https://coins.llama.fi/prices/historical';

export type PriceMap = ReadonlyMap<string, number>;

// Keys are lowercased token addresses; 'native' is priced via the wrapped native token.
export async function fetchPrices(fetcher: Fetcher, prefix: string, tokens: readonly string[], timestamp: number): Promise<PriceMap> {
  const unique = [...new Set(tokens.map((t) => t.toLowerCase()))].sort();
  if (unique.length === 0) return new Map();
  const coins = unique.map((t) => `${prefix}:${t}`).join(',');
  const res = await fetcher({ url: `${LLAMA}/${timestamp}/${coins}` });
  if (res.status !== 200) return new Map();
  const body = res.json as { coins?: Record<string, { price?: number }> } | null;
  const entries = Object.entries(body?.coins ?? {})
    .filter(([, v]) => typeof v.price === 'number')
    .map(([k, v]) => [k.slice(prefix.length + 1).toLowerCase(), v.price as number] as const);
  return new Map(entries);
}

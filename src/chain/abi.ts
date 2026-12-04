import type { Abi } from 'viem';
import type { Fetcher } from './http.ts';
import { cleanText } from '../decode/format.ts';

export type ContractAbi = { abi: Abi; name: string | null; source: 'sourcify' | 'etherscan' };

const SOURCIFY = 'https://sourcify.dev/server/v2/contract';
const ETHERSCAN = 'https://api.etherscan.io/v2/api';
const FOURBYTE = 'https://api.4byte.sourcify.dev/signature-database/v1/lookup';

export async function fetchAbi(fetcher: Fetcher, chainId: number, address: string, etherscanKey?: string): Promise<ContractAbi | null> {
  const sourcify = await fetcher({ url: `${SOURCIFY}/${chainId}/${address.toLowerCase()}?fields=abi,compilation` });
  const s = sourcify.json as { abi?: Abi; compilation?: { name?: string } } | null;
  if (sourcify.status === 200 && Array.isArray(s?.abi)) {
    return { abi: s.abi, name: s.compilation?.name ? cleanText(s.compilation.name) : null, source: 'sourcify' };
  }
  if (!etherscanKey) return null;
  const url = `${ETHERSCAN}?chainid=${chainId}&module=contract&action=getsourcecode&address=${address.toLowerCase()}&apikey=${etherscanKey}`;
  const res = await fetcher({ url });
  const e = res.json as { status?: string; result?: { ABI?: string; ContractName?: string }[] } | null;
  const row = e?.status === '1' ? e.result?.[0] : undefined;
  if (!row?.ABI || row.ABI.startsWith('Contract source code not verified')) return null;
  try {
    return { abi: JSON.parse(row.ABI) as Abi, name: row.ContractName ? cleanText(row.ContractName) : null, source: 'etherscan' };
  } catch {
    return null;
  }
}

export async function fetchSources(fetcher: Fetcher, chainId: number, address: string): Promise<Record<string, string> | null> {
  const res = await fetcher({ url: `${SOURCIFY}/${chainId}/${address.toLowerCase()}?fields=sources` });
  const body = res.json as { sources?: Record<string, { content?: string }> } | null;
  if (res.status !== 200 || !body?.sources) return null;
  return Object.fromEntries(Object.entries(body.sources).map(([file, v]) => [file, v.content ?? '']));
}

type FourByteEntry = { name: string; filtered?: boolean; hasVerifiedContract?: boolean };

// Candidates come back verified-first; collisions are common, so callers mark these as guesses.
export async function lookupSignatures(fetcher: Fetcher, hash: string, kind: 'function' | 'event'): Promise<string[]> {
  const key = hash.toLowerCase();
  const res = await fetcher({ url: `${FOURBYTE}?${kind}=${key}&filter=true` });
  if (res.status !== 200) return [];
  const body = res.json as { ok?: boolean; result?: Record<string, Record<string, FourByteEntry[] | null>> } | null;
  const entries = body?.result?.[kind]?.[key] ?? [];
  return [...entries]
    .filter((e) => !e.filtered)
    .sort((a, b) => Number(Boolean(b.hasVerifiedContract)) - Number(Boolean(a.hasVerifiedContract)))
    .map((e) => cleanText(e.name, 200));
}

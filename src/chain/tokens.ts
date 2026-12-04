import { decodeFunctionResult, encodeFunctionData, hexToString, parseAbi } from 'viem';
import type { Rpc } from './rpc.ts';

export type TokenMeta = { address: string; symbol: string; decimals: number | null };

const ERC20 = parseAbi(['function symbol() view returns (string)', 'function decimals() view returns (uint8)']);
const BYTES32_SYMBOL = parseAbi(['function symbol() view returns (bytes32)']);

// Latest-block reads: symbol and decimals do not change for normal tokens, and
// publicnode refuses most historical state reads without a token.
export async function fetchTokenMeta(rpc: Rpc, address: string): Promise<TokenMeta> {
  const call = (data: `0x${string}`) => rpc<`0x${string}`>('eth_call', [{ to: address, data }, 'latest']).catch(() => '0x' as const);
  const [symRaw, decRaw] = await Promise.all([
    call(encodeFunctionData({ abi: ERC20, functionName: 'symbol' })),
    call(encodeFunctionData({ abi: ERC20, functionName: 'decimals' })),
  ]);
  return { address: address.toLowerCase(), symbol: decodeSymbol(symRaw), decimals: decodeDecimals(decRaw) };
}

function decodeSymbol(raw: `0x${string}`): string {
  if (raw === '0x') return 'UNKNOWN';
  try {
    return clean(decodeFunctionResult({ abi: ERC20, functionName: 'symbol', data: raw }));
  } catch {
    try {
      const b = decodeFunctionResult({ abi: BYTES32_SYMBOL, functionName: 'symbol', data: raw });
      return clean(hexToString(b, { size: 32 }));
    } catch {
      return 'UNKNOWN';
    }
  }
}

function decodeDecimals(raw: `0x${string}`): number | null {
  if (raw === '0x') return null;
  try {
    return decodeFunctionResult({ abi: ERC20, functionName: 'decimals', data: raw });
  } catch {
    return null;
  }
}

// Token symbols are attacker-controlled text that ends up in the model prompt.
function clean(s: string): string {
  return s.replace(/\0/g, '').replace(/[^\x20-\x7e]/g, '?').trim().slice(0, 24) || 'UNKNOWN';
}

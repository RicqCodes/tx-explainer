import { decodeFunctionData, parseAbiItem, toFunctionSelector, type Abi, type AbiFunction } from 'viem';
import { cleanText, namedArgs, type Plain } from './format.ts';
import type { SelectorLookup } from './revert.ts';

export type DecodedCall = {
  selector: string | null;
  name: string;
  signature: string | null;
  args: Record<string, Plain> | null;
  source: 'none' | 'verified_abi' | '4byte_guess' | 'unknown';
  raw: Record<string, unknown> | null;
};

export async function decodeCall(input: string, abi: Abi | null, lookup: SelectorLookup): Promise<DecodedCall> {
  if (!input || input === '0x') return { selector: null, name: '(no calldata: plain ETH transfer)', signature: null, args: null, source: 'none', raw: null };
  const hex = input as `0x${string}`;
  const selector = hex.slice(0, 10).toLowerCase();
  const fromAbi = abi ? tryDecode(hex, abi.filter((i): i is AbiFunction => i.type === 'function')) : null;
  if (fromAbi) return { selector, ...fromAbi, source: 'verified_abi' };
  for (const sig of await lookup(selector)) {
    try {
      const fromGuess = tryDecode(hex, [parseAbiItem(`function ${sig}`) as AbiFunction]);
      if (fromGuess) return { selector, ...fromGuess, source: '4byte_guess' };
    } catch {
      // Wrong 4byte candidate; try the next.
    }
  }
  return { selector, name: 'unknown', signature: null, args: null, source: 'unknown', raw: null };
}

function tryDecode(hex: `0x${string}`, fns: AbiFunction[]) {
  const selector = hex.slice(0, 10).toLowerCase();
  const item = fns.find((f) => toFunctionSelector(f) === selector);
  if (!item) return null;
  try {
    const { args } = decodeFunctionData({ abi: [item], data: hex });
    const raw = Object.fromEntries(item.inputs.map((inp, i) => [inp.name || `arg${i}`, (args as readonly unknown[] | undefined)?.[i]]));
    const signature = `${item.name}(${item.inputs.map((i) => i.type).join(',')})`;
    return { name: cleanText(item.name), signature: cleanText(signature, 200), args: namedArgs(item.inputs, args as readonly unknown[]), raw };
  } catch {
    return null;
  }
}

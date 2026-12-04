import { decodeErrorResult, parseAbiItem, type Abi } from 'viem';
import { cleanText, namedArgs, toPlain, type Plain } from './format.ts';

export type SelectorLookup = (selector: string) => Promise<string[]>;

export type DecodedRevert = {
  selector: string;
  name: string;
  signature: string | null;
  args: Record<string, Plain> | null;
  source: 'standard' | 'verified_abi' | '4byte_guess' | 'unknown';
};

const PANIC_CODES: Record<number, string> = {
  0x01: 'assert failed',
  0x11: 'arithmetic overflow or underflow',
  0x12: 'division by zero',
  0x21: 'invalid enum value',
  0x22: 'bad storage byte array',
  0x31: 'pop on empty array',
  0x32: 'array index out of bounds',
  0x41: 'out of memory',
  0x51: 'call to uninitialized function',
};

export async function decodeRevert(data: string, abi: Abi | readonly unknown[] | null, lookup: SelectorLookup): Promise<DecodedRevert | null> {
  if (!data || data === '0x' || data.length < 10) return null;
  const hex = data as `0x${string}`;
  const selector = hex.slice(0, 10).toLowerCase();

  const standard = decodeStandard(hex, selector);
  if (standard) return standard;

  if (abi) {
    const fromAbi = tryDecode(hex, abi as Abi);
    if (fromAbi) return { selector, ...fromAbi, source: 'verified_abi' };
  }

  for (const sig of await lookup(selector)) {
    try {
      const item = parseAbiItem(`error ${sig}`);
      const decoded = tryDecode(hex, [item] as Abi);
      if (decoded) return { selector, ...decoded, source: '4byte_guess' };
    } catch {
      // A 4byte candidate whose signature does not parse or fit the data is just a wrong guess.
    }
  }
  return { selector, name: 'unknown', signature: null, args: null, source: 'unknown' };
}

function decodeStandard(hex: `0x${string}`, selector: string): DecodedRevert | null {
  if (selector !== '0x08c379a0' && selector !== '0x4e487b71') return null;
  const r = decodeErrorResult({ abi: [], data: hex });
  if (r.errorName === 'Panic') {
    const code = Number(r.args?.[0] ?? 0);
    const label = PANIC_CODES[code] ?? 'unknown panic';
    return { selector, name: 'Panic', signature: 'Panic(uint256)', args: { code: `0x${code.toString(16).padStart(2, '0')} ${label}` }, source: 'standard' };
  }
  return { selector, name: 'Error', signature: 'Error(string)', args: { reason: toPlain(r.args?.[0]) }, source: 'standard' };
}

function tryDecode(hex: `0x${string}`, abi: Abi) {
  try {
    const r = decodeErrorResult({ abi, data: hex });
    const item = r.abiItem as { name: string; inputs: readonly { name?: string; type: string }[] };
    if (r.errorName === 'Error' || r.errorName === 'Panic') return null;
    const signature = `${item.name}(${item.inputs.map((i) => i.type).join(',')})`;
    return { name: cleanText(r.errorName), signature: cleanText(signature, 200), args: namedArgs(item.inputs, r.args as readonly unknown[]) };
  } catch {
    return null;
  }
}

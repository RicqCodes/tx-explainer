const MAX_STRING = 200;
const MAX_BYTES_SHOWN = 32;

// Chain-sourced text (names, symbols, revert strings) is untrusted and reaches the model.
export function cleanText(s: string, max = 64): string {
  const cleaned = s.replace(/[\x00-\x1f\x7f]/g, '?');
  return cleaned.length > max ? `${cleaned.slice(0, max)}…` : cleaned;
}

export type Plain = string | number | boolean | null | Plain[] | { [k: string]: Plain };

// Raw decoded values become short, JSON-safe display values. Integers stay exact as
// decimal strings; callers that know the token scale them before this point.
export function toPlain(value: unknown): Plain {
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string') return shortString(value);
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value;
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(toPlain);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPlain(v)]));
  }
  return String(value);
}

function shortString(s: string): string {
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) return s.toLowerCase();
  if (/^0x[0-9a-fA-F]*$/.test(s) && s.length > 2 + MAX_BYTES_SHOWN * 2 && s.length !== 42) {
    return `${s.slice(0, 2 + MAX_BYTES_SHOWN * 2)}… (${(s.length - 2) / 2} bytes)`;
  }
  return cleanText(s, MAX_STRING);
}

export function namedArgs(
  inputs: readonly { name?: string; type: string }[],
  args: readonly unknown[] | Record<string, unknown> | undefined,
): Record<string, Plain> {
  if (!args) return {};
  const values = Array.isArray(args) ? args : inputs.map((inp, i) => (args as Record<string, unknown>)[inp.name ?? String(i)]);
  return Object.fromEntries(inputs.map((inp, i) => [cleanText(inp.name || `arg${i}`), toPlain(values[i])]));
}

import { decodeEventLog, maxUint160, maxUint256, toEventSelector, type Abi, type AbiEvent } from 'viem';
import type { RpcLog } from '../chain/types.ts';
import { labelFor } from '../labels/index.ts';
import type { ToolContext } from '../tools/context.ts';
import { scaleAmount } from './amounts.ts';
import { KNOWN_EVENTS } from './known-events.ts';
import { cleanText, namedArgs, toPlain, type Plain } from './format.ts';
import { readPoolTokens } from './pool.ts';

export type DecodedLog = {
  index: number;
  address: string;
  label: string | null;
  event: string;
  signature: string | null;
  source: 'verified_abi' | 'standard_abi' | '4byte_guess' | 'unknown';
  args: Record<string, Plain> | null;
};

type Raw = { item: AbiEvent; args: Record<string, unknown> };

export async function decodeLog(ctx: ToolContext, log: RpcLog): Promise<DecodedLog> {
  const base = { index: Number(log.logIndex), address: log.address.toLowerCase(), label: labelFor(ctx.chain, log.address) };
  const topic0 = log.topics[0];
  if (!topic0) return { ...base, event: '(anonymous)', signature: null, source: 'unknown', args: null };

  const verified = await ctx.abiOf(log.address);
  const fromOwn = verified ? tryDecode(log, verified.abi) : null;
  const implementation = fromOwn ? null : await ctx.implementationAbiOf(log.address);
  const fromVerified = fromOwn ?? (implementation ? tryDecode(log, implementation.abi) : null);
  const fromKnown = fromVerified ? null : tryDecode(log, KNOWN_EVENTS);
  const raw = fromVerified ?? fromKnown;
  if (raw) {
    return {
      ...base,
      event: cleanText(raw.item.name),
      signature: cleanText(`${raw.item.name}(${raw.item.inputs.map((i) => i.type).join(',')})`, 200),
      source: fromVerified ? 'verified_abi' : 'standard_abi',
      args: await enrich(ctx, log, raw),
    };
  }
  const guesses = await ctx.lookup(topic0, 'event');
  const guess = guesses[0];
  return { ...base, event: guess ? guess.split('(')[0]! : 'unknown', signature: guess ?? null, source: guess ? '4byte_guess' : 'unknown', args: null };
}

function tryDecode(log: RpcLog, abi: Abi | readonly unknown[]): Raw | null {
  const events = (abi as Abi).filter((i): i is AbiEvent => i.type === 'event' && toEventSelector(i) === log.topics[0]);
  for (const item of events) {
    try {
      const d = decodeEventLog({ abi: [item], topics: log.topics as [`0x${string}`], data: log.data, strict: true });
      const args = Array.isArray(d.args)
        ? Object.fromEntries(item.inputs.map((inp, i) => [inp.name || `arg${i}`, (d.args as unknown[])[i]]))
        : (d.args as Record<string, unknown>);
      return { item, args };
    } catch {
      // Same topic0 with a different indexed layout (ERC-20 vs ERC-721 Transfer); try the next.
    }
  }
  return null;
}

// Amount scaling happens here so the model never sees raw token units. Values are
// read by position, not name: verified ABIs name the same field value, wad or amount.
async function enrich(ctx: ToolContext, log: RpcLog, raw: Raw): Promise<Record<string, Plain>> {
  const { item, args } = raw;
  const sig = item.inputs.map((i) => i.type).join(',');
  const names = item.inputs.map((inp, i) => cleanText(inp.name || `arg${i}`));
  const vals = item.inputs.map((inp, i) => args[inp.name || `arg${i}`]);
  const plain = namedArgs(item.inputs, vals);
  const token = async (address: unknown, value: unknown, max?: bigint): Promise<Plain> => {
    if (typeof address !== 'string' || typeof value !== 'bigint') return toPlain(value);
    const meta = await ctx.tokenOf(address);
    if (max !== undefined && value >= max) return { amount: 'unlimited', symbol: meta.symbol, token_address: meta.address };
    if (meta.decimals === null) return { amount: value.toString(), symbol: meta.symbol, token_address: meta.address, note: 'decimals unknown, unscaled' };
    return { amount: scaleAmount(value, meta.decimals), symbol: meta.symbol, token_address: meta.address };
  };
  const scaled = async (pairs: [number, unknown][]) => {
    const out = { ...plain };
    for (const [i, tokenAddress] of pairs) out[names[i]!] = await token(tokenAddress, vals[i]);
    return out;
  };

  if (item.name === 'Transfer' && log.topics.length === 4) return { ...plain, note: 'NFT transfer (ERC-721); last arg is a token id, not an amount' };
  if (item.name === 'Transfer' && sig === 'address,address,uint256' && log.topics.length === 3) return scaled([[2, log.address]]);
  if (item.name === 'Approval' && sig === 'address,address,uint256' && log.topics.length === 3) {
    return { ...plain, [names[2]!]: await token(log.address, vals[2], maxUint256) };
  }
  if ((item.name === 'Deposit' || item.name === 'Withdrawal') && sig === 'address,uint256') return scaled([[1, log.address]]);
  // Aave V2/V3: collateral and debt amounts are in their own assets' decimals.
  if (item.name === 'LiquidationCall' && sig === 'address,address,address,uint256,uint256,address,bool') {
    return { ...plain, [names[3]!]: await token(vals[1], vals[3], maxUint256), [names[4]!]: await token(vals[0], vals[4]) };
  }
  if (item.name === 'FlashLoan' && sig === 'address,address,address,uint256,uint8,uint256,uint16') return scaled([[3, vals[2]], [5, vals[2]]]);
  if (item.name === 'FlashLoan' && sig === 'address,address,address,uint256,uint256,uint16') return scaled([[3, vals[2]], [4, vals[2]]]);
  if (item.name === 'Permit' && sig.startsWith('address,address,address,uint160')) {
    return { ...plain, [names[3]!]: await token(vals[1], vals[3], maxUint160), [names[4]!]: isoTime(vals[4]) };
  }
  if (item.name === 'Swap' && (sig === 'address,address,int256,int256,uint160,uint128,int24' || sig === 'address,uint256,uint256,uint256,uint256,address')) {
    const pool = await readPoolTokens(ctx, log.address);
    if (!pool) return { ...plain, note: 'pool tokens unknown; amounts unscaled' };
    if (sig.includes('int24')) {
      const out = await scaled([[2, pool.token0], [3, pool.token1]]);
      const { [names[4]!]: _price, [names[5]!]: _liquidity, ...rest } = out;
      return { ...rest, note: 'V3 pool view: positive = pool received, negative = pool paid out' };
    }
    return scaled([[1, pool.token0], [2, pool.token1], [3, pool.token0], [4, pool.token1]]);
  }
  const hasInts = item.inputs.some((i) => /int/.test(i.type));
  return hasInts ? { ...plain, note: 'integers shown unscaled' } : plain;
}

function isoTime(v: unknown): Plain {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 2 ** 40 ? new Date(n * 1000).toISOString() : toPlain(v);
}

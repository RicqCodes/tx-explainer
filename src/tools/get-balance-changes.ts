import { formatEther, toEventSelector } from 'viem';
import { netMovements, NATIVE, type Movement } from '../balances/net.ts';
import { fetchPrices } from '../chain/prices.ts';
import type { RpcLog } from '../chain/types.ts';
import { scaleAmount, toUsd } from '../decode/amounts.ts';
import { canonicalTokenFor, labelFor } from '../labels/index.ts';
import type { ToolContext } from './context.ts';
import { fetchTxBundle } from './fetch-tx.ts';
import { fetchTrace } from './fetch-trace.ts';
import { nativeMovesFromTrace } from '../trace/eth-moves.ts';

const TRANSFER = toEventSelector('event Transfer(address indexed from, address indexed to, uint256 value)');
const DEPOSIT = toEventSelector('event Deposit(address indexed dst, uint256 wad)');
const WITHDRAWAL = toEventSelector('event Withdrawal(address indexed src, uint256 wad)');
const ZERO = '0x0000000000000000000000000000000000000000';
const MAX_SANE_DECIMALS = 36;

const topicAddress = (t: string) => `0x${t.slice(26)}`.toLowerCase();

// nativeFromTrace: native ETH comes from the call trace, so WETH events add no ETH legs.
// depositViaTxValue (log-only fallback): the tx called WETH directly, so the ETH leg is the tx value.
export type NativeMode = { nativeFromTrace?: boolean; depositViaTxValue?: boolean };

export function movementsFromLogs(logs: readonly RpcLog[], wrappedNative: string, mode: NativeMode = {}): { movements: Movement[]; flags: string[] } {
  const flags = new Set<string>();
  const movements = logs.flatMap((log): Movement[] => {
    const asset = log.address.toLowerCase();
    const [t0, t1, t2, t3] = log.topics;
    if (t0 === TRANSFER && t1 && t2 && !t3 && log.data.length === 66) {
      return [{ asset, from: topicAddress(t1), to: topicAddress(t2), amount: BigInt(log.data) }];
    }
    if (t0 === TRANSFER && t3) {
      flags.add('NFT (ERC-721) transfers are present and not counted in balance changes.');
      return [];
    }
    // WETH emits Deposit/Withdrawal, not Transfer, when it mints and burns.
    if (asset === wrappedNative && t0 === DEPOSIT && t1) {
      const who = topicAddress(t1);
      const wad = BigInt(log.data);
      const minted: Movement = { asset, from: ZERO, to: who, amount: wad };
      return mode.nativeFromTrace || mode.depositViaTxValue ? [minted] : [minted, { asset: NATIVE, from: who, to: asset, amount: wad }];
    }
    if (asset === wrappedNative && t0 === WITHDRAWAL && t1) {
      const who = topicAddress(t1);
      const wad = BigInt(log.data);
      const burned: Movement = { asset, from: who, to: ZERO, amount: wad };
      if (mode.nativeFromTrace) return [burned];
      flags.add('WETH was unwrapped; where that ETH went next is only visible in the call trace, which was unavailable.');
      return [burned, { asset: NATIVE, from: asset, to: who, amount: wad }];
    }
    return [];
  });
  return { movements, flags: [...flags] };
}

export async function getBalanceChanges(ctx: ToolContext, hash: string) {
  const bundle = await fetchTxBundle(ctx, hash);
  if (!bundle) return { error: `Transaction ${hash} not found on ${ctx.chain}` };
  const { tx, receipt, block, timestamp } = bundle;
  const feeRecipient = block.miner.toLowerCase();
  const wrapped = ctx.config.wrappedNative;
  const success = receipt.status === '0x1';
  const trace = success ? await fetchTrace(ctx, hash).catch(() => null) : null;
  const fromLogs = success
    ? movementsFromLogs(receipt.logs, wrapped, { nativeFromTrace: Boolean(trace), depositViaTxValue: tx.to?.toLowerCase() === wrapped })
    : { movements: [], flags: [] };
  const value = BigInt(tx.value);
  const nativeMoves: Movement[] = trace
    ? nativeMovesFromTrace(trace)
    : success && value > 0n && tx.to ? [{ asset: NATIVE, from: tx.from, to: tx.to, amount: value }] : [];
  const deltas = netMovements([...fromLogs.movements, ...nativeMoves]);

  const tokens = [...new Set(deltas.map((d) => d.asset).filter((a) => a !== NATIVE))];
  const metas = new Map((await Promise.all(tokens.map((t) => ctx.tokenOf(t)))).map((m) => [m.address, m]));
  const prices = await fetchPrices(ctx.fetcher, ctx.config.llamaPrefix, [...tokens, wrapped], timestamp).catch(() => new Map<string, number>());
  const blobFee = receipt.blobGasUsed && receipt.blobGasPrice ? BigInt(receipt.blobGasUsed) * BigInt(receipt.blobGasPrice) : 0n;
  const fee = BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice) + blobFee;
  const nativePrice = prices.get(wrapped) ?? null;

  const rows = deltas.map((d) => {
    const meta = d.asset === NATIVE ? null : metas.get(d.asset);
    const decimals = d.asset === NATIVE ? 18 : meta?.decimals != null && meta.decimals <= MAX_SANE_DECIMALS ? meta.decimals : null;
    const amount = decimals === null ? d.delta.toString() : scaleAmount(d.delta, decimals);
    const price = d.asset === NATIVE ? nativePrice : prices.get(d.asset) ?? null;
    return {
      address: d.address,
      label: labelFor(ctx.chain, d.address) ?? (d.address === feeRecipient ? 'block fee recipient (builder)' : null),
      asset: d.asset === NATIVE ? ctx.config.nativeSymbol : meta?.symbol ?? 'UNKNOWN',
      token_address: d.asset === NATIVE ? null : d.asset,
      amount: decimals === null ? `${amount} (unscaled, decimals unknown)` : amount,
      usd: decimals === null ? null : toUsd(amount, price),
    };
  });

  const flags = [
    ...fromLogs.flags,
    ...(success ? [] : ['Transaction reverted: no balances changed except the gas fee.']),
    ...(success && !trace ? ['Call trace unavailable: native ETH moved inside contract calls is not counted.'] : []),
    ...(success && !trace && !tx.to && value > 0n ? ['Contract creation with ETH value: not counted without the call trace.'] : []),
    ...rows.flatMap((r) => {
      const canonical = r.token_address ? canonicalTokenFor(ctx.chain, r.asset) : null;
      return canonical && canonical !== r.token_address ? [`${r.asset} at ${r.token_address} is not the canonical ${r.asset} (${canonical}); possibly a lookalike token.`] : [];
    }),
    ...rows.filter((r) => r.usd === null && !r.amount.includes('unscaled')).map((r) => `No price found for ${r.asset} (${r.token_address ?? 'native'}).`),
  ];

  return {
    rows,
    gas_fee: { payer: tx.from.toLowerCase(), eth: formatEther(fee), usd: toUsd(formatEther(fee), nativePrice) },
    priced_at: new Date(timestamp * 1000).toISOString(),
    flags: [...new Set(flags)],
  };
}

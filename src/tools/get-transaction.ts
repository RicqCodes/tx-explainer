import { formatEther } from 'viem';
import { decodeCall } from '../decode/call.ts';
import type { Plain } from '../decode/format.ts';
import { decodeRevert, type DecodedRevert } from '../decode/revert.ts';
import { decodeRouterCommands } from '../decode/universal-router.ts';
import { labelFor } from '../labels/index.ts';
import { delegationTarget } from '../chain/delegation.ts';
import type { ToolContext } from './context.ts';
import { fetchTxBundle } from './fetch-tx.ts';
import { fetchTrace } from './fetch-trace.ts';


export async function getTransaction(ctx: ToolContext, hash: string) {
  const bundle = await fetchTxBundle(ctx, hash);
  if (!bundle) return { error: `Transaction ${hash} not found on ${ctx.chain}` };
  const { tx, receipt, block, timestamp } = bundle;
  const reverted = receipt.status !== '0x1';
  const toAddress = (tx.to ?? receipt.contractAddress ?? '').toLowerCase() || null;
  const contract = tx.to ? await ctx.abiOf(tx.to) : null;
  const selectorLookup = (sel: string) => ctx.lookup(sel, 'function');
  const call = tx.to ? await decodeCall(tx.input, contract?.abi ?? null, selectorLookup) : null;
  // Code at this block, so a wallet that delegated to a contract (EIP-7702) shows what it ran.
  const toCode = tx.to ? await ctx.rpc<string>('eth_getCode', [tx.to.toLowerCase(), receipt.blockNumber]).catch(() => null) : null;
  const delegate = toCode ? delegationTarget(toCode) : null;
  const gasUsed = BigInt(receipt.gasUsed);
  const fee = gasUsed * BigInt(receipt.effectiveGasPrice);

  return {
    hash,
    chain: ctx.chain,
    status: reverted ? 'reverted' : 'success',
    block: Number(receipt.blockNumber),
    timestamp: new Date(timestamp * 1000).toISOString(),
    block_fee_recipient: block.miner.toLowerCase(),
    from: { address: tx.from.toLowerCase(), label: labelFor(ctx.chain, tx.from) },
    to: toAddress ? {
      address: toAddress,
      label: labelFor(ctx.chain, toAddress),
      contract_name: contract?.name ?? null,
      verified: Boolean(contract),
      created_by_this_tx: !tx.to,
      ...(delegate && {
        delegated_to: { address: delegate, label: labelFor(ctx.chain, delegate) },
        note: 'A wallet (EOA), not a contract, running code delegated to another contract (EIP-7702). Calls to it run that contract with the wallet\'s own funds. Check whether the wallet owner set this up.',
      }),
    } : null,
    value_eth: formatEther(BigInt(tx.value)),
    gas_used: gasUsed.toString(),
    gas_fee_eth: formatEther(fee),
    method: call && {
      name: call.name,
      signature: call.signature,
      source: call.source,
      ...withRouterPlan(call.name, toAddress && labelFor(ctx.chain, toAddress), call.args, call.raw),
    },
    revert: reverted ? await revertInfo(ctx, hash, contract?.abi ?? null, selectorLookup) : null,
    log_count: receipt.logs.length,
  };
}

// Router step inputs are opaque ABI words; show the plan instead of raw 32-byte values.
function withRouterPlan(name: string, label: string | null, args: Record<string, Plain> | null, raw: Record<string, unknown> | null) {
  if (name !== 'execute' || !label?.includes('Universal Router') || typeof raw?.commands !== 'string') return { args };
  const steps = decodeRouterCommands(raw.commands);
  return { args: { ...args, inputs: `${steps.length} encoded step inputs (not decoded yet)` }, router_steps: steps };
}

async function revertInfo(ctx: ToolContext, hash: string, abi: readonly unknown[] | null, lookup: (s: string) => Promise<string[]>): Promise<DecodedRevert | { error: string }> {
  try {
    const top = await fetchTrace(ctx, hash);
    const decoded = await decodeRevert(top.output ?? '0x', abi, lookup);
    return decoded ?? { error: top.error ? `reverted with no data (${top.error})` : 'reverted with no data' };
  } catch (err) {
    return { error: `revert data unavailable: ${(err as Error).message}` };
  }
}

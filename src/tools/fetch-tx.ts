import type { RpcBlock, RpcReceipt, RpcTx } from '../chain/types.ts';
import type { ToolContext } from './context.ts';

export type TxBundle = { tx: RpcTx; receipt: RpcReceipt; block: RpcBlock; timestamp: number };

export async function fetchTxBundle(ctx: ToolContext, hash: string): Promise<TxBundle | null> {
  const [tx, receipt] = await Promise.all([
    ctx.rpc<RpcTx | null>('eth_getTransactionByHash', [hash]),
    ctx.rpc<RpcReceipt | null>('eth_getTransactionReceipt', [hash]),
  ]);
  if (!tx || !receipt) return null;
  const block = await ctx.rpc<RpcBlock>('eth_getBlockByNumber', [receipt.blockNumber, false]);
  return { tx, receipt, block, timestamp: Number(block.timestamp) };
}

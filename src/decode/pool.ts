import { decodeFunctionResult, encodeFunctionData, parseAbi } from 'viem';
import type { ToolContext } from '../tools/context.ts';

const POOL = parseAbi(['function token0() view returns (address)', 'function token1() view returns (address)']);

export async function readPoolTokens(ctx: ToolContext, pool: string): Promise<{ token0: string; token1: string } | null> {
  try {
    const [r0, r1] = await Promise.all(
      (['token0', 'token1'] as const).map((fn) =>
        ctx.rpc<`0x${string}`>('eth_call', [{ to: pool, data: encodeFunctionData({ abi: POOL, functionName: fn }) }, 'latest']),
      ),
    );
    return {
      token0: decodeFunctionResult({ abi: POOL, functionName: 'token0', data: r0! }).toLowerCase(),
      token1: decodeFunctionResult({ abi: POOL, functionName: 'token1', data: r1! }).toLowerCase(),
    };
  } catch {
    return null;
  }
}

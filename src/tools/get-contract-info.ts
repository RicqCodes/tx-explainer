import type { AbiFunction } from 'viem';
import { fetchSources } from '../chain/abi.ts';
import { readProxy } from '../chain/proxy.ts';
import { cleanText } from '../decode/format.ts';
import { extractFunction } from '../decode/source.ts';
import { labelFor } from '../labels/index.ts';
import { delegationTarget } from '../chain/delegation.ts';
import type { ToolContext } from './context.ts';

const MAX_FUNCTIONS = 60;

const signature = (f: AbiFunction) => cleanText(`${f.name}(${f.inputs.map((i) => i.type).join(',')})`, 200);

export async function getContractInfo(ctx: ToolContext, address: string, functionName: string | null = null) {
  const addr = address.toLowerCase();
  const code = await ctx.rpc<string>('eth_getCode', [addr, 'latest']);
  const delegate = code ? delegationTarget(code) : null;
  if (delegate) return { address: addr, label: labelFor(ctx.chain, addr), is_contract: false, delegated_to: { address: delegate, label: labelFor(ctx.chain, delegate) }, note: 'A wallet (EOA) whose code is delegated to another contract (EIP-7702) at the latest block. Look up the delegate to see what it runs.' };
  if (!code || code === '0x') return { address: addr, label: labelFor(ctx.chain, addr), is_contract: false, note: 'No code at latest block: a wallet, or a contract that self-destructed.' };

  const proxy = await readProxy(ctx.rpc, addr, code);
  const [own, impl] = await Promise.all([ctx.abiOf(addr), proxy ? ctx.abiOf(proxy.implementation) : Promise.resolve(null)]);
  const abi = impl ?? own;
  const fns = (abi?.abi ?? []).filter((i): i is AbiFunction => i.type === 'function');
  const writes = fns.filter((f) => f.stateMutability !== 'view' && f.stateMutability !== 'pure');

  let source: { file: string; code: string } | { error: string } | null = null;
  if (functionName) {
    const sources = await fetchSources(ctx.fetcher, ctx.config.id, proxy?.implementation ?? addr).catch(() => null);
    source = sources ? extractFunction(sources, functionName) ?? { error: `function ${cleanText(functionName)} not found in verified source` } : { error: 'no verified source on Sourcify' };
  }

  return {
    address: addr,
    label: labelFor(ctx.chain, addr),
    is_contract: true,
    verified: Boolean(own),
    name: own?.name ?? null,
    abi_source: own?.source ?? null,
    proxy: proxy && {
      kind: proxy.kind,
      implementation: proxy.implementation,
      implementation_label: labelFor(ctx.chain, proxy.implementation),
      implementation_name: impl?.name ?? null,
      implementation_verified: Boolean(impl),
      note: 'Implementation read at the latest block; it may have changed since the transaction.',
    },
    state_changing_functions: writes.slice(0, MAX_FUNCTIONS).map(signature),
    view_function_count: fns.length - writes.length,
    ...(writes.length > MAX_FUNCTIONS ? { functions_cut: writes.length - MAX_FUNCTIONS } : {}),
    ...(functionName ? { source } : {}),
  };
}

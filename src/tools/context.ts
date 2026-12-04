import { CHAINS, type ChainConfig, type ChainName } from '../chain/config.ts';
import { memoFetcher, type Fetcher } from '../chain/http.ts';
import { makeRpc, type Rpc } from '../chain/rpc.ts';
import { fetchAbi, lookupSignatures, type ContractAbi } from '../chain/abi.ts';
import { fetchTokenMeta, type TokenMeta } from '../chain/tokens.ts';
import { readProxy } from '../chain/proxy.ts';

export type ToolContext = {
  chain: ChainName;
  config: ChainConfig;
  fetcher: Fetcher;
  rpc: Rpc;
  traceRpc: Rpc;
  abiOf: (address: string) => Promise<ContractAbi | null>;
  implementationAbiOf: (address: string) => Promise<ContractAbi | null>;
  tokenOf: (address: string) => Promise<TokenMeta>;
  lookup: (hash: string, kind: 'function' | 'event') => Promise<string[]>;
};

export function makeContext(chain: ChainName, fetcher: Fetcher, etherscanKey?: string): ToolContext {
  const config = CHAINS[chain];
  const f = memoFetcher(fetcher);
  const rpc = makeRpc(f, config.rpcUrls);
  return {
    chain,
    config,
    fetcher: f,
    rpc,
    traceRpc: makeRpc(f, config.traceUrl),
    abiOf: (address) => fetchAbi(f, config.id, address, etherscanKey).catch(() => null),
    // Proxies emit events whose ABI lives on the implementation (read at latest block).
    implementationAbiOf: async (address) => {
      const code = await rpc<string>('eth_getCode', [address.toLowerCase(), 'latest']).catch(() => '0x');
      if (!code || code === '0x') return null;
      const proxy = await readProxy(rpc, address.toLowerCase(), code);
      return proxy ? fetchAbi(f, config.id, proxy.implementation, etherscanKey).catch(() => null) : null;
    },
    tokenOf: (address) => fetchTokenMeta(rpc, address),
    lookup: (hash, kind) => lookupSignatures(f, hash, kind).catch(() => []),
  };
}

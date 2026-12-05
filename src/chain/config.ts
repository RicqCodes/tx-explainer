// drpc comes second on most chains: its free tier traces and serves old blocks, but rate-limits.
export const CHAINS = {
  ethereum: {
    id: 1,
    name: 'Ethereum',
    rpcUrls: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org'],
    traceUrl: 'https://eth.drpc.org',
    llamaPrefix: 'ethereum',
    nativeCoingeckoIds: ['ethereum'],
    nativeSymbol: 'ETH',
    wrappedNative: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
    explorer: 'https://etherscan.io',
    explorerName: 'Etherscan',
  },
  bsc: {
    id: 56,
    name: 'BNB Chain',
    // publicnode wants a token for old receipts and drpc fails or answers null for them; BNB Chain's own node still serves them.
    rpcUrls: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org', 'https://bsc.drpc.org'],
    traceUrl: 'https://bsc.drpc.org',
    llamaPrefix: 'bsc',
    nativeCoingeckoIds: ['binancecoin'],
    nativeSymbol: 'BNB',
    wrappedNative: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
    explorer: 'https://bscscan.com',
    explorerName: 'BscScan',
  },
  base: {
    id: 8453,
    name: 'Base',
    rpcUrls: ['https://base-rpc.publicnode.com', 'https://base.drpc.org'],
    traceUrl: 'https://base.drpc.org',
    llamaPrefix: 'base',
    nativeCoingeckoIds: ['ethereum'],
    nativeSymbol: 'ETH',
    wrappedNative: '0x4200000000000000000000000000000000000006',
    explorer: 'https://basescan.org',
    explorerName: 'Basescan',
  },
  arbitrum: {
    id: 42161,
    name: 'Arbitrum',
    rpcUrls: ['https://arbitrum-one-rpc.publicnode.com', 'https://arbitrum.drpc.org'],
    // The free tier has no historical state here, so older traces fail and balances fall back to logs.
    traceUrl: 'https://arbitrum.drpc.org',
    llamaPrefix: 'arbitrum',
    nativeCoingeckoIds: ['ethereum'],
    nativeSymbol: 'ETH',
    wrappedNative: '0x82af49447d8a07e3bd95bd0d56f35241523fbab1',
    explorer: 'https://arbiscan.io',
    explorerName: 'Arbiscan',
  },
  optimism: {
    id: 10,
    name: 'Optimism',
    rpcUrls: ['https://optimism-rpc.publicnode.com', 'https://optimism.drpc.org'],
    traceUrl: 'https://optimism.drpc.org',
    llamaPrefix: 'optimism',
    nativeCoingeckoIds: ['ethereum'],
    nativeSymbol: 'ETH',
    wrappedNative: '0x4200000000000000000000000000000000000006',
    explorer: 'https://optimistic.etherscan.io',
    explorerName: 'Optimism Etherscan',
  },
  polygon: {
    id: 137,
    name: 'Polygon',
    rpcUrls: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon.drpc.org'],
    traceUrl: 'https://polygon.drpc.org',
    llamaPrefix: 'polygon',
    nativeCoingeckoIds: ['polygon-ecosystem-token', 'matic-network'],
    nativeSymbol: 'POL',
    wrappedNative: '0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270',
    explorer: 'https://polygonscan.com',
    explorerName: 'PolygonScan',
  },
} as const;

export type ChainName = keyof typeof CHAINS;
export type ChainConfig = (typeof CHAINS)[ChainName];
export const CHAIN_NAMES = Object.keys(CHAINS) as ChainName[];

export function isChainName(value: string): value is ChainName {
  return Object.hasOwn(CHAINS, value);
}

// Replay files are data: an unknown chain name falls back to Ethereum rather than breaking the page.
export function chainOrDefault(value: string): ChainName {
  return isChainName(value) ? value : 'ethereum';
}

export function explorerTxUrl(chain: ChainName, hash: string): string {
  return `${CHAINS[chain].explorer}/tx/${hash}`;
}

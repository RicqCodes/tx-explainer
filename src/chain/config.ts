export const CHAINS = {
  ethereum: {
    id: 1,
    name: 'Ethereum',
    rpcUrls: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org'],
    traceUrl: 'https://eth.drpc.org',
    llamaPrefix: 'ethereum',
    nativeSymbol: 'ETH',
    wrappedNative: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
  },
} as const;

export type ChainName = keyof typeof CHAINS;
export type ChainConfig = (typeof CHAINS)[ChainName];
export const CHAIN_NAMES = Object.keys(CHAINS) as ChainName[];

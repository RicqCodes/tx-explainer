import ethereum from './ethereum.json' with { type: 'json' };
import bsc from './bsc.json' with { type: 'json' };
import base from './base.json' with { type: 'json' };
import arbitrum from './arbitrum.json' with { type: 'json' };
import optimism from './optimism.json' with { type: 'json' };
import polygon from './polygon.json' with { type: 'json' };
import type { ChainName } from '../chain/config.ts';

const LABELS: Record<ChainName, Record<string, string>> = { ethereum, bsc, base, arbitrum, optimism, polygon };

const CANONICAL_TOKENS: Record<ChainName, Record<string, string>> = {
  ethereum: {
    WETH: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
    USDT: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    USDC: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    DAI: '0x6b175474e89094c44da98b954eedeac495271d0f',
    WBTC: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599',
  },
  bsc: {
    'WBNB': '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
    'USDT': '0x55d398326f99059ff775485246999027b3197955',
    'USDC': '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
    'BUSD': '0xe9e7cea3dedca5984780bafc599bd69add087d56',
    'BTCB': '0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c',
    'ETH': '0x2170ed0880ac9a755fd29b2688956bd959f933f8',
  },
  base: {
    'WETH': '0x4200000000000000000000000000000000000006',
    'USDC': '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    'USDBC': '0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',
    'DAI': '0x50c5725949a6f0c72e6c4a641f24049a917db0cb',
    'CBBTC': '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',
  },
  arbitrum: {
    'WETH': '0x82af49447d8a07e3bd95bd0d56f35241523fbab1',
    'USDC': '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
    'USDC.E': '0xff970a61a04b1ca14834a43f5de4533ebddb5cc8',
    'USDT': '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',
    'WBTC': '0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f',
    'DAI': '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1',
    'ARB': '0x912ce59144191c1204e64559fe8253a0e49e6548',
  },
  optimism: {
    'WETH': '0x4200000000000000000000000000000000000006',
    'USDC.E': '0x7f5c764cbc14f9669b88837ca1490cca17c31607',
    'USDC': '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
    'USDT': '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58',
    'DAI': '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1',
    'WBTC': '0x68f180fcce6836688e9084f035309e29bf0a2095',
    'OP': '0x4200000000000000000000000000000000000042',
  },
  polygon: {
    'WPOL': '0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270',
    'USDC': '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359',
    'USDC.E': '0x2791bca1f2de4661ed88a30c99a7a9449aa84174',
    'USDT': '0xc2132d05d31c914a87c6611c10748aeb04b58e8f',
    'WETH': '0x7ceb23fd6bc0add59e62ac25578270cff1b9f619',
    'WBTC': '0x1bfd67037b42cf73acf2047067bd4f2c47d9bfd6',
    'DAI': '0x8f3cf7ad23cd3cadbd9735aff958023239c6a063',
  },
};

export function canonicalTokenFor(chain: ChainName, symbol: string): string | null {
  return CANONICAL_TOKENS[chain][symbol.toUpperCase()] ?? null;
}

// Labels come only from this canonical list, so a fake "USDC" never gets a trusted name.
export function labelFor(chain: ChainName, address: string): string | null {
  return LABELS[chain][address.toLowerCase()] ?? null;
}

// Any token on the chain's canonical list, bridged versions included, is genuine.
export function isCanonicalToken(chain: ChainName, address: string): boolean {
  return Object.values(CANONICAL_TOKENS[chain]).includes(address.toLowerCase());
}

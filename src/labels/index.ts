import ethereum from './ethereum.json' with { type: 'json' };
import type { ChainName } from '../chain/config.ts';

const LABELS: Record<ChainName, Record<string, string>> = { ethereum };

const CANONICAL_TOKENS: Record<ChainName, Record<string, string>> = {
  ethereum: {
    WETH: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
    USDT: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    USDC: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    DAI: '0x6b175474e89094c44da98b954eedeac495271d0f',
    WBTC: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599',
  },
};

export function canonicalTokenFor(chain: ChainName, symbol: string): string | null {
  return CANONICAL_TOKENS[chain][symbol.toUpperCase()] ?? null;
}

// Labels come only from this canonical list, so a fake "USDC" never gets a trusted name.
export function labelFor(chain: ChainName, address: string): string | null {
  return LABELS[chain][address.toLowerCase()] ?? null;
}

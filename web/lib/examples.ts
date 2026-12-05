export type Example = { name: string; title: string; blurb: string };

// The four cards on the home page; every other recorded run is listed below them.
export const FEATURED: Example[] = [
  { name: 'swap', title: 'A token swap on Uniswap', blurb: 'Someone sells 106,358 TRIA for 282.77 USDT through the Universal Router.' },
  { name: 'liquidation', title: 'An Aave liquidation', blurb: 'A bot repays a WETH loan with a flash loan and takes the WBTC collateral.' },
  { name: 'exploit', title: 'The Euler Finance exploit', blurb: 'March 2023. A flash loan and a self-liquidation drain 8.9M DAI.' },
  { name: 'revert', title: 'A swap that failed', blurb: 'The price moved past the sender’s limit, so the router cancelled it.' },
];

export const OTHER_TITLES: Record<string, string> = {
  'liquidation-x3': 'Three Aave liquidations in one transaction',
  'revert-v4': 'A Uniswap v4 swap that failed on slippage',
  'bot-swap': 'A trading bot swapping WETH for USDC',
  nomad: 'The Nomad bridge drain, August 2022',
  'curve-peth': 'The Curve pETH pool reentrancy, July 2023',
  beanstalk: 'The Beanstalk governance attack, April 2022',
  bybit: 'The Bybit cold wallet takeover, February 2025',
  'bybit-drain': 'The Bybit drain, February 2025',
  'binance-drain': 'The Binance hot wallet drain, October 2026',
  'uwu-lend': 'The UwU Lend oracle attack, June 2024',
  penpie: 'The Penpie reentrancy, September 2024',
  resupply: 'The Resupply exchange-rate exploit, June 2025',
  truebit: 'The Truebit overflow exploit, January 2026',
  mobius: 'The Mobius token mint exploit, May 2025',
  'moonwell-wrseth': 'The Moonwell wrsETH oracle error, November 2025',
  'gmx-v1': 'The GMX v1 GLP drain, July 2025',
  sonne: 'The Sonne Finance donation attack, May 2024',
  bonqdao: 'The BonqDAO oracle attack, February 2023',
  'plain-transfer': 'A plain ETH transfer',
  'v2-multihop': 'A two-pool route on Uniswap v2',
  'nft-purchase': 'An NFT bought on OpenSea',
};

export function titleFor(name: string): string {
  return FEATURED.find((e) => e.name === name)?.title ?? OTHER_TITLES[name] ?? name;
}

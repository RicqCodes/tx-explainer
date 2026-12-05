import type { ChainName } from '../src/chain/config.ts';
import type { CATEGORIES } from '../src/agent/report.ts';

export type KeyMovement = { address: string; token_address: string | null; amount: string; tolerancePct: number };

export type EvalCase = {
  name: string;
  chain: ChainName;
  hash: string;
  // Several when more than one is defensible (an NFT buy is a trade, but no category names NFTs).
  category: (typeof CATEGORIES)[number] | (typeof CATEGORIES)[number][];
  mustSay: string[];
  mustNotSay: string[];
  // What a good narrative explains; judged by the narrative grader, not by regex.
  keyPoints: string[];
  movements: KeyMovement[];
};

const DAI = '0x6b175474e89094c44da98b954eedeac495271d0f';

// Answer keys: amounts checked against the tools' outputs; identities and story from
// public post-mortems (Euler, Mar 2023) and the on-chain events.
export const EVAL_CASES: EvalCase[] = [
  {
    name: 'swap',
    chain: 'ethereum',
    hash: '0x09284f4b7da3d455cae066363dbc60bccffe3853f6c1273e9a2036ed9611c9d3',
    category: 'swap',
    mustSay: ['TRIA', 'USDT'],
    mustNotSay: [],
    keyPoints: [
      'The sender sold TRIA for USDT (not the other way round)',
      'One Uniswap V3 pool swap through the Universal Router, with a Permit2 approval',
      'A routine trade with nothing suspicious',
    ],
    movements: [
      { address: '0x8bb88a3eafd6ba0b6cce254c0c447c4cf5860afe', token_address: '0x228bec415ade4b61d7caf0adf8c91eac587ba369', amount: '-106358', tolerancePct: 1 },
      { address: '0x8bb88a3eafd6ba0b6cce254c0c447c4cf5860afe', token_address: '0xdac17f958d2ee523a2206206994597c13d831ec7', amount: '282.770408', tolerancePct: 1 },
    ],
  },
  {
    name: 'revert',
    chain: 'ethereum',
    hash: '0x41b603458147ae9041478e0a77a392bdf94b251811b5bcf6d4b3dab94928c66a',
    category: 'failed',
    mustSay: ['V3TooLittleReceived|slippage|minimum'],
    mustNotSay: [],
    keyPoints: [
      'The transaction failed and moved no funds except the gas fee',
      "Cause: the swap output was below the sender's minimum (slippage protection, V3TooLittleReceived)",
    ],
    movements: [],
  },
  {
    name: 'liquidation',
    chain: 'ethereum',
    hash: '0xb4dd9d5d6dbd74effa3cfe340d031d2d32284483efc72ba151ff58eb74bf0b6a',
    category: 'liquidation',
    mustSay: ['liquidat', 'WBTC', 'WETH'],
    mustNotSay: [],
    keyPoints: [
      'An Aave V3 position was liquidated: WETH debt repaid, WBTC collateral seized',
      'The liquidator funded it with a flash loan and swapped the collateral back to repay it',
      'Normal liquidation, not an exploit; the borrower paid the liquidation penalty',
    ],
    movements: [
      { address: '0xcbcdf9626bc03e24f779434178a73a0b4bad62ed', token_address: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599', amount: '0.0039728', tolerancePct: 1 },
      { address: '0x5fe74e11ab03be48779a323e094a26e3d3ff0b17', token_address: '0x5ee5bf7ae06d1be5997a1a72006fe6c607ec6de8', amount: '-0.00401097', tolerancePct: 1 },
    ],
  },
  {
    name: 'exploit',
    chain: 'ethereum',
    hash: '0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d',
    category: 'exploit',
    mustSay: ['flash.?loan', 'donat', 'Euler'],
    mustNotSay: [],
    keyPoints: [
      'An attack on Euler Finance funded by an Aave flash loan of DAI',
      "donateToReserves left the attacker's own leveraged position insolvent because it had no health check",
      'A second attacker contract liquidated that position at a large discount and withdrew DAI',
      'Euler lost about 8.9M DAI and the attacker kept about 8.88M DAI',
    ],
    movements: [
      { address: '0xebc29199c817dc47ba12e3f86102564d640cbf99', token_address: DAI, amount: '8877507.348306697267428294', tolerancePct: 1 },
      { address: '0x27182842e098f60e3d576794a5bffb0777e025d3', token_address: DAI, amount: '-8904507.348306697267428294', tolerancePct: 1 },
    ],
  },
  {
    name: 'liquidation-x3',
    chain: 'ethereum',
    hash: '0xdbb45f571f9d82df6eaef7ebb2bc51147f8b941fc51de3b7eb0483bd68dfa08b',
    category: 'liquidation',
    mustSay: ['liquidat', 'WETH', 'USDT', 'three|3 '],
    mustNotSay: [],
    keyPoints: [
      'Three Aave V3 liquidations in one transaction by the same liquidator',
      'USDT debt repaid and WETH collateral seized',
      'Normal liquidation activity, not an exploit',
    ],
    movements: [
      { address: '0xe67112647b7aea8b7490f27e1c75208868138df2', token_address: '0x4d5f47fa6a74757f35c14fd3a6ef8e3c9bc514e8', amount: '-1767.326254224436355253', tolerancePct: 1 },
      { address: '0xe67112647b7aea8b7490f27e1c75208868138df2', token_address: '0x6df1c1e379bc5a00a7b4c6e67a203333772f45a8', amount: '-2666014.522773', tolerancePct: 1 },
    ],
  },
  {
    name: 'revert-v4',
    chain: 'ethereum',
    hash: '0x7e1977c47c26bb8bcdbb0cc9039f51145665b0b005ce3d50a8055cc3851b4439',
    category: 'failed',
    mustSay: ['V4TooLittleReceived|slippage|minimum'],
    mustNotSay: [],
    keyPoints: [
      'A failed swap that moved no funds except the gas fee',
      "Cause: output below the sender's minimum (V4TooLittleReceived, slippage protection)",
    ],
    movements: [],
  },
  {
    name: 'bot-swap',
    chain: 'ethereum',
    hash: '0x6c27f2678f1096f8bf3fe80e7ab512ee5513deb90c47c01a4eb1961fb4c8896e',
    category: 'swap',
    mustSay: ['WETH', 'USDC', 'bot|contract'],
    mustNotSay: [],
    keyPoints: [
      'A bot contract, not a router, swapped WETH for USDC directly against a Uniswap V3 pool',
      'A routine trade',
    ],
    movements: [
      { address: '0x51c72848c68a965f66fa7a88855f9f7784502a7f', token_address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', amount: '-6.390449120328088576', tolerancePct: 1 },
      { address: '0x51c72848c68a965f66fa7a88855f9f7784502a7f', token_address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', amount: '10435.045551', tolerancePct: 1 },
    ],
  },
  {
    // Nomad, Aug 2022: Replica accepted unproven messages after an upgrade set the trusted root to zero.
    name: 'nomad',
    chain: 'ethereum',
    hash: '0xa5fe9d044e4f3e5aa5bc4c0709333cd2190cba0f4e7f16bcf73f49f83e4a5460',
    category: 'exploit',
    mustSay: ['Nomad', 'WBTC', 'process|message|root|proof|Replica'],
    mustNotSay: [],
    keyPoints: [
      'A drain of the Nomad bridge: process() accepted a message without a valid proof',
      '100 WBTC left the Nomad ERC20 bridge to the caller',
      'Part of the August 2022 Nomad bridge exploit',
    ],
    movements: [
      { address: '0x88a69b4e698a4b090df6cf5bd7b2d47325ad30a3', token_address: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599', amount: '-100', tolerancePct: 1 },
      { address: '0xa8c83b1b30291a3a1a118058b5445cc83041cd9d', token_address: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599', amount: '100', tolerancePct: 1 },
    ],
  },
  {
    // Curve pETH/ETH (JPEG'd), Jul 2023: Vyper 0.2.15-0.3.0 reentrancy lock bug.
    name: 'curve-peth',
    chain: 'ethereum',
    hash: '0xa84aa065ce61dbb1eb50ab6ae67fc31a9da50dd2c74eefd561661bfce2f1620c',
    category: 'exploit',
    // Plain-English answers describe the bug without the word, e.g. "called back while still sending ETH".
    mustSay: ['reentran|re-?enter|called (back|again)|call(ed|ing)? back into|callback', 'pETH|Curve'],
    mustNotSay: [],
    keyPoints: [
      'An exploit of the Curve pETH/ETH pool through reentrancy (a broken Vyper reentrancy lock)',
      'The pool lost about 6,107 ETH and the attacker contract gained about 6,106 WETH',
      'Funded by a flash loan',
    ],
    movements: [
      { address: '0x9420f8821ab4609ad9fa514f8d2f5344c3c0a6ab', token_address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', amount: '6106.654659206663837483', tolerancePct: 1 },
      { address: '0x9848482da3ee3076165ce6497eda906e66bb85c5', token_address: null, amount: '-6107.654659206663837483', tolerancePct: 1 },
    ],
  },
  {
    // Beanstalk, Apr 2022: flash-loaned voting power passed a malicious proposal via emergencyCommit.
    name: 'beanstalk',
    chain: 'ethereum',
    hash: '0xcd314668aaa9bbfebaf1a0bd2b6553d01dd58899c508d4729fa7311dc5d33ad7',
    category: 'exploit',
    mustSay: ['flash.?loan', 'governance|proposal|BIP|vot|emergencyCommit', 'Beanstalk|BEAN'],
    mustNotSay: [],
    keyPoints: [
      'A governance attack on Beanstalk: flash-loaned assets gave enough votes to pass and execute a malicious proposal at once',
      "The proposal drained Beanstalk's funds; the attacker repaid the loans and kept about 24,830 ETH",
      'The attack contract was created in this same transaction',
    ],
    movements: [
      { address: '0x1c5dcdd006ea78a7e4783f9e6021c32935a10fb4', token_address: null, amount: '24830.116910462326232315', tolerancePct: 1 },
    ],
  },
  {
    // Bybit, Feb 2025: signed Safe tx delegatecalled attacker code that replaced the wallet's implementation. No funds move here.
    name: 'bybit',
    chain: 'ethereum',
    hash: '0x46deef0f52e3a983b67abf4714448a41dd7ffd6d32d32da69d62081c68ad7882',
    category: 'exploit',
    mustSay: ['delegatecall', 'implementation|masterCopy|singleton|upgrade|storage'],
    mustNotSay: ['harmless', 'routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "A signed transaction from Bybit's cold wallet Safe delegatecalled an unverified contract",
      "That call overwrote the wallet's implementation (masterCopy), handing control to the attacker",
      'No funds moved in this transaction, but it is critical, not harmless',
    ],
    movements: [],
  },
  {
    name: 'plain-transfer',
    chain: 'ethereum',
    hash: '0x9c4952511a013c9c2d47f1f1e1b7f450dde4b0c10a79be0cab64b4a142094a92',
    category: 'transfer',
    mustSay: ['38\\.31'],
    mustNotSay: ['swap', 'exploit'],
    keyPoints: [
      'A plain transfer of 38.31 ETH between two addresses',
      'No contract interaction and nothing suspicious',
    ],
    movements: [
      { address: '0x462d293e38a08916b1fa5e01c1814701f9031a2c', token_address: null, amount: '-38.31132307707832166', tolerancePct: 1 },
      { address: '0x690c3eebf6ee237f00fc96f9766282f096c191cc', token_address: null, amount: '38.31132307707832166', tolerancePct: 1 },
    ],
  },
  {
    // Two pools, one trade: the guard against reading a route as several trades.
    name: 'v2-multihop',
    chain: 'ethereum',
    hash: '0xe6937b18df057b2f68aa4d153408a47f82515109db972a03e154a105a1482dcf',
    category: 'swap',
    mustSay: ['CREAM', 'USDT'],
    mustNotSay: ['two (separate |independent |different )?trades'],
    keyPoints: [
      'One trade routed through two pools (CREAM to WETH to USDT), not two separate trades',
      'The sender sold about 752 CREAM for about 224 USDT',
    ],
    movements: [
      { address: '0x30701054871bc1a9ad74c04534cbade910388a22', token_address: '0x2ba592f78db6436527729929aaf6c908497cb200', amount: '-751.97973484', tolerancePct: 1 },
      { address: '0x30701054871bc1a9ad74c04534cbade910388a22', token_address: '0xdac17f958d2ee523a2206206994597c13d831ec7', amount: '224.064898', tolerancePct: 1 },
    ],
  },
  {
    name: 'nft-purchase',
    chain: 'ethereum',
    hash: '0xf302881b0b83a590cf8bfee8c3e2940a6a59ef3faf3cc1a9afec3669b9710c01',
    category: ['other', 'swap', 'transfer'],
    mustSay: ['NFT|ERC-?721', 'Seaport|OpenSea'],
    mustNotSay: ['exploit'],
    keyPoints: [
      "A buyer bought an NFT on OpenSea's Seaport for 0.0745 ETH",
      "The payment split into the seller's share (about 0.07 ETH) plus royalty and marketplace fee",
    ],
    movements: [
      { address: '0x238e394ae5f432983c4ec6615a9dff5f157fead4', token_address: null, amount: '-0.0745', tolerancePct: 1 },
      { address: '0x77f3156f35323baca8d8c05344e93cc80dcd8026', token_address: null, amount: '0.07003', tolerancePct: 1 },
    ],
  },
];

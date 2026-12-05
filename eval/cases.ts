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
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "A signed transaction from Bybit's cold wallet Safe delegatecalled an unverified contract",
      "That call overwrote the wallet's implementation (masterCopy), handing control to the attacker",
      'No funds moved in this transaction, but it is critical, not harmless',
    ],
    movements: [],
  },
  {
    // Bybit, Feb 2025: three minutes after the takeover tx above, the same EOA drained the ETH through the planted code.
    name: 'bybit-drain',
    chain: 'ethereum',
    hash: '0xb61413c495fdad6114a7aa863a00b2e3c28945979a10885b12b30316ea9f072c',
    category: 'exploit',
    mustSay: ['Bybit', 'sweep', '401,?346|401k|401 thousand|401,000'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "An outside address, not Bybit's signers, called sweepETH on Bybit's cold wallet Safe",
      'The wallet delegatecalled the attacker contract that an earlier transaction had installed as its implementation',
      'About 401,347 ETH (about $1.1B) left the cold wallet for an attacker address',
      'The main ETH drain of the February 2025 Bybit hack',
    ],
    movements: [
      { address: '0x1db92e2eebc8e0c075a02bea49a2935bcd2dfcf4', token_address: null, amount: '-401346.768858404671846374', tolerancePct: 1 },
      { address: '0x47666fab8bd0ac7003bce3f5c3585383f09486e2', token_address: null, amount: '401346.768858404671846374', tolerancePct: 1 },
    ],
  },
  {
    // Binance, Oct 2026: the attacker's EIP-7702 delegation on the Binance 14 hot wallet ran sweep(to, tokens[])
    // and moved about $2.5B in 64 assets to one address in a single tx. Found on-chain from reported amounts.
    name: 'binance-drain',
    chain: 'ethereum',
    hash: '0x53bd38b816c23e74134786c29a8c18d792777998a3b9326047b583100e88e2f3',
    category: 'exploit',
    mustSay: ['Binance', 'USDT', 'sweep'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "An outside address called sweep on the Binance 14 hot wallet, which ran code it had not approved, not a normal withdrawal",
      'About 1.62B USDT and 167,464 ETH, plus dozens of other tokens, left the wallet for one receiving address',
      'About $2.5B moved in this one transaction, part of the October 2026 Binance hack',
    ],
    movements: [
      { address: '0x28c6c06298d514db089934071355e5743bf21d60', token_address: '0xdac17f958d2ee523a2206206994597c13d831ec7', amount: '-1615409498.97324', tolerancePct: 1 },
      { address: '0x5227f603c1ee34ce3c06efe6477003bdfccb2f8c', token_address: null, amount: '167464.247856558836135296', tolerancePct: 1 },
    ],
  },
  {
    // UwU Lend, Jun 2024: oracle read spot prices from Curve pools; the first of three attack txs (~$19.4M total).
    name: 'uwu-lend',
    chain: 'ethereum',
    hash: '0x242a0fb4fde9de0dc2fd42e8db743cbc197ffa2bf6a036ba0bba303df296408b',
    category: 'exploit',
    mustSay: ['UwU', 'sUSDe|USDe', 'oracle|manipulat'],
    mustNotSay: [],
    keyPoints: [
      "A price-oracle attack on UwU Lend: flash-loaned funds moved the sUSDe price on the Curve pools UwU's oracle read",
      'At the wrong price the attack contract borrowed DAI, USDT, WETH and WBTC from UwU Lend that it never repaid',
      'The attacker EOA kept about 1,947 ETH; the attack contract was created in this same transaction',
      'One of three attack transactions on 10 June 2024',
    ],
    movements: [
      { address: '0x841ddf093f5188989fa1524e7b893de64b421f47', token_address: null, amount: '1946.890359917336418913', tolerancePct: 1 },
      { address: '0xb95bd0793bcc5524af358ffaae3e38c3903c7626', token_address: DAI, amount: '-3520271.928241005850941584', tolerancePct: 1 },
    ],
  },
  {
    // Penpie, Sep 2024: a fake Pendle market reentered batchHarvestMarketRewards; the largest Ethereum tx (~$16M of ~$27M).
    name: 'penpie',
    chain: 'ethereum',
    hash: '0x56e09abb35ff12271fdb38ff8a23e4d4a7396844426a94c4d3af2e8b7a0a2813',
    category: 'exploit',
    mustSay: ['reentran', 'Penpie|Pendle', 'flash.?loan'],
    mustNotSay: [],
    keyPoints: [
      "A reentrancy attack on Penpie: the attacker's own fake Pendle market called back into batchHarvestMarketRewards during the harvest",
      "Flash-loaned tokens deposited mid-harvest were counted as rewards, so the attacker claimed Penpie's staked Pendle LP tokens",
      'The attack contract redeemed them and ended with about 2,723 wstETH, 2.52M sUSDe, 1,373 agETH and 894 rswETH',
    ],
    movements: [
      { address: '0x4af4c234b8cb6e060797e87afb724cfb1d320bb7', token_address: '0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0', amount: '2722.896986125761481022', tolerancePct: 1 },
      { address: '0x4af4c234b8cb6e060797e87afb724cfb1d320bb7', token_address: '0x9d39a5de30e57443bff2a8307a4256c8797a3497', amount: '2522685.569779116882495579', tolerancePct: 1 },
      { address: '0x6e799758cee75dae3d84e09d40dc416ecf713652', token_address: '0xc374f7ec85f8c7de3207a10bb1978ba104bda3b2', amount: '-1751.057261156763848727', tolerancePct: 1 },
    ],
  },
  {
    // Resupply, Jun 2025: a donation made a brand-new market's exchange rate round to zero, skipping the solvency check.
    name: 'resupply',
    chain: 'ethereum',
    hash: '0xffbbd492e0605a8bb6d490c3cd879e87ff60862b0684160d08fd5711e7a872d3',
    category: 'exploit',
    mustSay: ['Resupply|reUSD', 'donat|exchange rate|round', '10,?000,?000|10M|10 million'],
    mustNotSay: [],
    keyPoints: [
      "An attack on Resupply's new crvUSD/wstUSR market, funded by a USDC flash loan",
      "The attacker donated crvUSD to inflate the vault's share price, so the market's exchange rate rounded down to zero and the solvency check passed",
      'With one wei of collateral it borrowed 10M freshly minted reUSD',
      'It sold the reUSD through Curve into USDC and ETH; the attacker addresses kept about 3.6M USDC and 2,411 ETH',
    ],
    movements: [
      { address: '0x6d9f6e900ac2ce6770fd9f04f98b7b0fc355e2ea', token_address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', amount: '3616156.705369', tolerancePct: 1 },
      { address: '0x886f786618623fffb2be59830a47661ae6492e16', token_address: null, amount: '1607.700021898685802647', tolerancePct: 1 },
    ],
  },
  {
    // Truebit, Jan 2026: an unchecked overflow in getPurchasePrice (Solidity 0.6) priced new TRU at zero.
    name: 'truebit',
    chain: 'ethereum',
    hash: '0xcd4755645595094a8ab984d0db7e3b4aabde72a5c87c4f176a030629c47fb014',
    category: 'exploit',
    mustSay: ['overflow', 'Truebit|TRU', '8,?535'],
    mustNotSay: [],
    keyPoints: [
      "An integer overflow in Truebit's purchase contract (no overflow checks in Solidity 0.6) made the price of newly minted TRU zero",
      'Over several rounds the attack contract bought TRU for nothing and sold it back to the contract for ETH',
      "Truebit's contract lost about 8,535 ETH to the attacker",
    ],
    movements: [
      { address: '0x6c8ec8f14be7c01672d31cfa5f2cefeab2562b50', token_address: null, amount: '8535.353576519732789359', tolerancePct: 1 },
      { address: '0x764c64b2a09b09acb100b80d8c505aa6a0302ef2', token_address: null, amount: '-8535.453576519732789359', tolerancePct: 1 },
    ],
  },
  {
    // Mobius (MBU), May 2025: an extra 10^18 factor in the deposit pricing minted ~9.73 quadrillion MBU for 0.001 WBNB (~$2.16M).
    name: 'mobius',
    chain: 'bsc',
    hash: '0x2a65254b41b42f39331a0bcc9f893518d6b106e80d9a476b8ca3816325f4a150',
    category: 'exploit',
    mustSay: ['Mobius|MBU', '2,?15[67],?\\d{3}|2\\.1[56] ?(M|million)', 'mint'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "Mobius's MBU contract priced deposits with an extra 10^18 factor, so a tiny BNB deposit minted a huge amount of MBU",
      'The attack contract deposited 0.001 WBNB and received about 9.73 quadrillion newly minted MBU',
      'It sold 28.5M MBU into the PancakeSwap MBU/USDT pool, which lost about 2.157M USDT to the attacker',
    ],
    movements: [
      { address: '0xb5252fcef718f8629f81f1dfcff869594ad478c6', token_address: '0x55d398326f99059ff775485246999027b3197955', amount: '-2157126.179348943736411799', tolerancePct: 1 },
      { address: '0xb32a53af96f7735d47f4b76c525bd5eb02b42600', token_address: '0x55d398326f99059ff775485246999027b3197955', amount: '2157126.179348943736411799', tolerancePct: 1 },
    ],
  },
  {
    // Moonwell, Nov 2025: the wrsETH feed briefly priced wrsETH at ~1.65M ETH; one of several borrow txs (~$1M to the attacker in all).
    name: 'moonwell-wrseth',
    chain: 'base',
    hash: '0x190a491c0ef095d5447d6d813dc8e2ec11a5710e189771c24527393a2beb05ac',
    category: 'exploit',
    mustSay: ['Moonwell', 'wrsETH', 'wstETH'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "Moonwell's price feed for wrsETH briefly valued one wrsETH at about 1.65 million ETH, millions of times its real price",
      'The attack contract supplied a dust amount of wrsETH (about 0.00002) as collateral and borrowed about 20.59 wstETH from Moonwell',
      'It swapped the wstETH to WETH and unwrapped it, ending with about 24.92 ETH; the loan is never repaid, so Moonwell is left with bad debt',
      'One of several such transactions on 4 November 2025',
    ],
    movements: [
      { address: '0x627fe393bc6edda28e99ae648fd6ff362514304b', token_address: '0xc1cba3fcea344f92d9239c08c0568f6f2f0ee452', amount: '-20.5920969349422768', tolerancePct: 1 },
      { address: '0x42ecd332d47c91cbc83b39bd7f53cebe5e9734bb', token_address: null, amount: '24.917534577559974182', tolerancePct: 1 },
    ],
  },
  {
    // GMX v1, Jul 2025: a reentrancy let the attacker push down BTC's global average short price, inflating GLP; this tx redeems it (~$42M).
    name: 'gmx-v1',
    chain: 'arbitrum',
    hash: '0x03182d3f0956a91c4e4c8f225bbc7975f9434fab042228c7acdc5ec9a32626ef',
    category: 'exploit',
    mustSay: ['GMX', 'GLP', '4[0-3](\\.\\d+)? ?(M|million)|4[0-3],\\d{3},\\d{3}'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      'The main drain of the GMX v1 exploit on Arbitrum: the attacker cashed out GLP at a price far above its real value',
      "Earlier steps had used a reentrancy in GMX v1's order execution to push the global average short price of BTC far down, which inflated GLP",
      'Funded by a USDC flash loan from a Uniswap pool',
      'The GMX Vault lost about $42M in FRAX, USDC, WBTC, WETH, USDT, DAI, UNI and LINK to the attack contract',
    ],
    movements: [
      { address: '0x489ee077994b6658eafa855c308275ead8097c4a', token_address: '0xaf88d065e77c8cc2239327c5edb3a432268e5831', amount: '-9753398.610908', tolerancePct: 1 },
      { address: '0x7d3bd50336f64b7a473c51f54e7f0bd6771cc355', token_address: '0xaf88d065e77c8cc2239327c5edb3a432268e5831', amount: '9749629.327098', tolerancePct: 1 },
    ],
  },
  {
    // Sonne Finance, May 2024: Compound v2 donation and rounding attack on a new, empty soVELO market (~$20M in all).
    name: 'sonne',
    chain: 'optimism',
    hash: '0x9312ae377d7ebdf3c7c3a86f80514878deb5df51aad38b6191d55db53e42b7f0',
    category: 'exploit',
    mustSay: ['Sonne', 'VELO', '79[45]|768,?9\\d\\d|769(,000|K| thousand)'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "An attack on Sonne Finance, a Compound v2 fork on Optimism, through its new and nearly empty soVELO market",
      'The attacker donated VELO straight to soVELO so its two wei of shares looked hugely valuable, borrowed against them and redeemed with rounding in its favour',
      "Sonne's USDC.e market lost about 768,934 USDC.e and its WETH market about 795 WETH; the attack contract kept about 724,277 USDC.e and 794 WETH",
      'Part of the May 2024 Sonne Finance exploit, about $20M in total',
    ],
    movements: [
      { address: '0xec8fea79026ffed168ccf5c627c7f486d77b765f', token_address: '0x7f5c764cbc14f9669b88837ca1490cca17c31607', amount: '-768933.765799', tolerancePct: 1 },
      { address: '0x02fa2625825917e9b1f8346a465de1bbc150c5b9', token_address: '0x7f5c764cbc14f9669b88837ca1490cca17c31607', amount: '724276.902167', tolerancePct: 1 },
    ],
  },
  {
    // BonqDAO, Feb 2023: the attacker reported its own WALBT price to the Tellor oracle; the second of two txs liquidates other users' troves.
    name: 'bonqdao',
    chain: 'polygon',
    hash: '0xa02d0c3d16d6ee0e0b6a42c3cc91997c2b40c87d777136dedebe8ee0f47f32b1',
    category: 'exploit',
    mustSay: ['Bonq|BEUR', 'W?ALBT', 'oracle|price|Tellor'],
    mustNotSay: ['harmless', '(is|was|looks|seems) (a |like a )?routine', 'nothing (suspicious|unusual)'],
    keyPoints: [
      "An oracle attack on BonqDAO: the attacker staked 10 TRB in Tellor and reported a near-zero WALBT price itself, which Bonq's oracle accepted at once",
      "At that price it liquidated dozens of other users' WALBT-backed troves, paying only about 1.34M BEUR of their debt",
      'The attack contract took about 113.8M WALBT; the largest trove lost 85M WALBT',
      'The second of two attack transactions on 1 February 2023; the first minted 100M BEUR against an inflated WALBT price',
    ],
    movements: [
      { address: '0x4c92667eeff2689b5246afc85cc4b432940b0f19', token_address: '0x35b2ece5b1ed6a7a99b83508f8ceeab8661e0632', amount: '-85000000', tolerancePct: 1 },
      { address: '0xed596991ac5f1aa1858da66c67f7cfa76e54b5f1', token_address: '0x35b2ece5b1ed6a7a99b83508f8ceeab8661e0632', amount: '113813998.369826208354681311', tolerancePct: 1 },
    ],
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

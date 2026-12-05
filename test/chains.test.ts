import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAINS, CHAIN_NAMES, explorerTxUrl } from '../src/chain/config.ts';
import { canonicalTokenFor, labelFor } from '../src/labels/index.ts';

const ADDRESS = /^0x[0-9a-f]{40}$/;
const HASH = `0x${'ab'.repeat(32)}`;

test('Ethereum, BNB Chain, Base, Arbitrum, Optimism and Polygon are supported', () => {
  assert.deepEqual([...CHAIN_NAMES].sort(), ['arbitrum', 'base', 'bsc', 'ethereum', 'optimism', 'polygon']);
});

test('every chain has a unique id, https endpoints, a price prefix and a lowercase wrapped native token', () => {
  const ids = CHAIN_NAMES.map((n) => CHAINS[n].id);
  assert.equal(new Set(ids).size, ids.length);
  for (const n of CHAIN_NAMES) {
    const c = CHAINS[n];
    assert.ok(c.rpcUrls.length > 0 && c.rpcUrls.every((u) => u.startsWith('https://')), n);
    assert.ok(c.traceUrl.startsWith('https://'), n);
    assert.ok(c.llamaPrefix.length > 0 && c.nativeSymbol.length > 0, n);
    assert.match(c.wrappedNative, ADDRESS, n);
  }
});

test('each chain links to its own block explorer', () => {
  assert.equal(explorerTxUrl('ethereum', HASH), `https://etherscan.io/tx/${HASH}`);
  assert.equal(explorerTxUrl('bsc', HASH), `https://bscscan.com/tx/${HASH}`);
  assert.equal(explorerTxUrl('base', HASH), `https://basescan.org/tx/${HASH}`);
  assert.equal(explorerTxUrl('arbitrum', HASH), `https://arbiscan.io/tx/${HASH}`);
  assert.equal(explorerTxUrl('optimism', HASH), `https://optimistic.etherscan.io/tx/${HASH}`);
  assert.equal(explorerTxUrl('polygon', HASH), `https://polygonscan.com/tx/${HASH}`);
});

test('labels and canonical tokens are per chain, so the same symbol maps to each chain’s own contract', () => {
  assert.equal(canonicalTokenFor('bsc', 'usdt'), '0x55d398326f99059ff775485246999027b3197955');
  assert.equal(canonicalTokenFor('ethereum', 'USDT'), '0xdac17f958d2ee523a2206206994597c13d831ec7');
  assert.notEqual(canonicalTokenFor('arbitrum', 'USDC'), canonicalTokenFor('base', 'USDC'));
  for (const n of CHAIN_NAMES) {
    assert.match(canonicalTokenFor(n, CHAINS[n].nativeSymbol === 'ETH' ? 'WETH' : `W${CHAINS[n].nativeSymbol}`) ?? '', ADDRESS, n);
    assert.equal(labelFor(n, CHAINS[n].wrappedNative) !== null, true, n);
  }
  assert.equal(labelFor('bsc', '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'), null);
});

test('bridged stablecoins in the canonical list count as genuine, not lookalikes', async () => {
  const { isCanonicalToken } = await import('../src/labels/index.ts');
  assert.equal(isCanonicalToken('arbitrum', '0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8'), true);
  assert.equal(isCanonicalToken('optimism', '0x7f5c764cbc14f9669b88837ca1490cca17c31607'), true);
  assert.equal(isCanonicalToken('arbitrum', '0x0000000000000000000000000000000000000bad'), false);
});

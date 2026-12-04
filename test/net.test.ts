import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netMovements, NATIVE } from '../src/balances/net.ts';

const A = '0x00000000000000000000000000000000000000aa';
const B = '0x00000000000000000000000000000000000000bb';
const C = '0x00000000000000000000000000000000000000cc';
const T = '0x00000000000000000000000000000000000000f1';

test('nets transfers per address per asset and drops zero deltas', () => {
  const deltas = netMovements([
    { asset: T, from: A, to: B, amount: 100n },
    { asset: T, from: B, to: C, amount: 100n },
    { asset: NATIVE, from: C, to: A, amount: 5n },
  ]);
  assert.deepEqual(deltas, [
    { address: A, asset: T, delta: -100n },
    { address: A, asset: NATIVE, delta: 5n },
    { address: C, asset: T, delta: 100n },
    { address: C, asset: NATIVE, delta: -5n },
  ]);
});

test('address matching is case-insensitive', () => {
  const deltas = netMovements([
    { asset: T, from: A.toUpperCase().replace('0X', '0x'), to: B, amount: 1n },
    { asset: T.toUpperCase().replace('0X', '0x'), from: B, to: A, amount: 1n },
  ]);
  assert.deepEqual(deltas, []);
});

test('does not mutate its input', () => {
  const input = Object.freeze([Object.freeze({ asset: T, from: A, to: B, amount: 1n })]);
  assert.doesNotThrow(() => netMovements(input));
});

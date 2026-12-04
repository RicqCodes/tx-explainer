import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayAmount, displayUsd, hashGroups, shortHex } from '../web/lib/format.ts';

test('amounts get a sign, grouping and a trimmed tail, without float rounding', () => {
  assert.equal(displayAmount('8877507.348306697267428294'), '+8,877,507.348306…');
  assert.equal(displayAmount('-106358'), '−106,358');
  assert.equal(displayAmount('282.770408'), '+282.770408');
  assert.equal(displayAmount('0.000100'), '+0.0001');
  assert.equal(displayAmount('not a number'), 'not a number');
});

test('hashes split into four-character groups and shorten for tables', () => {
  assert.equal(hashGroups('0x' + 'ab12'.repeat(16)).length, 16);
  assert.equal(shortHex('0x8bb88a3eafd6ba0b6cce254c0c447c4cf5860afe'), '0x8bb8…0afe');
});

test('usd is compact for large values and uses a true minus sign', () => {
  assert.equal(displayUsd(-8806824.9), '−$8.81M');
  assert.equal(displayUsd(26703.81), '$26,703.81');
  assert.equal(displayUsd(-176.4), '−$176.40');
  assert.equal(displayUsd(null), 'n/a');
});

test('diagram amounts are compact for big numbers and short for small ones', async () => {
  const { compactAmount } = await import('../web/lib/format.ts');
  assert.equal(compactAmount('-8877507.348306697267428294'), '8.88M');
  assert.equal(compactAmount('27000'), '27,000');
  assert.equal(compactAmount('0.110796608064610836'), '0.1107…');
  assert.equal(compactAmount('-0.00007543817152822'), '0.000075');
});

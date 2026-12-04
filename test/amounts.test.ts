import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scaleAmount, toUsd } from '../src/decode/amounts.ts';
import { formatUsd } from '../src/agent/report.ts';

test('scales raw token units by decimals without float error', () => {
  assert.equal(scaleAmount(1_234_567n, 6), '1.234567');
  assert.equal(scaleAmount(10n ** 18n, 18), '1');
  assert.equal(scaleAmount(-5_000_000n, 6), '-5');
  assert.equal(scaleAmount(123_456_789_012_345_678_901_234_567n, 18), '123456789.012345678901234567');
});

test('usd value is rounded to cents and null without a price', () => {
  assert.equal(toUsd('2.5', 3000.123), 7500.31);
  assert.equal(toUsd('-1', 1), -1);
  assert.equal(toUsd('1', null), null);
});

test('report usd puts the sign before the dollar sign', () => {
  assert.equal(formatUsd(-281.97), '-$281.97');
  assert.equal(formatUsd(1234.5), '$1,234.50');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byValue } from '../src/tools/get-balance-changes.ts';

test('balance rows come biggest dollar value first, unpriced last, so a size cap never hides the main movement', () => {
  const row = (asset: string, usd: number | null) => ({ address: '0x1', label: null, asset, token_address: null, amount: '1', usd });
  const sorted = byValue([row('A', -5), row('B', null), row('C', 388_000_000), row('D', -1_613_000_000), row('E', 0.5)]);
  assert.deepEqual(sorted.map((r) => r.asset), ['D', 'C', 'A', 'E', 'B']);
});

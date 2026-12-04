import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easeOutCubic, figureAt, netAt } from '../web/lib/countup.ts';
import { figureUsd } from '../web/lib/gainloss.ts';
import { displayUsd } from '../web/lib/format.ts';

test('easeOutCubic starts at 0, ends at 1 and clamps outside', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(-1), 0);
  assert.equal(easeOutCubic(2), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);
});

test('figureAt ends exactly on the final figure', () => {
  assert.equal(figureAt(-8806824.9, 1), figureUsd(-8806824.9));
  assert.equal(figureAt(26703.81, 1), figureUsd(26703.81));
});

test('figureAt keeps the final unit while counting, so the text does not jump', () => {
  assert.equal(figureAt(8806824.9, 0.5), '$4.4M');
  assert.equal(figureAt(8806824.9, 0), '$0M');
  assert.equal(figureAt(2_500_000_000, 0.5), '$1.25B');
  assert.equal(figureAt(26703.81, 0.5), '$13,352');
});

test('netAt shows cents for small amounts and ends on the final text', () => {
  assert.equal(netAt(-11.81, 1), displayUsd(11.81));
  assert.equal(netAt(-11.81, 0.5), displayUsd(5.905));
  assert.equal(netAt(-8806824.9, 1), figureUsd(8806824.9));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageAt, isMoneyKnown, segmentsFor, toX, toMs } from '../web/lib/stage.ts';
import type { Step, ToolStep } from '../web/lib/replay.ts';

const tool = (id: string, n: number, name: string, at: number, done: number | null): ToolStep => ({ kind: 'tool', id, n, at_ms: at, done_ms: done, name, args: {}, summary: `${name} done`, isError: false, output: null });
const STEPS: Step[] = [
  { kind: 'note', id: 'n0', at_ms: 0, text: 'Starting with the overview.' },
  tool('t1', 1, 'get_transaction', 100, 1000),
  tool('t2', 2, 'get_balance_changes', 1000, 3000),
  { kind: 'note', id: 'n1', at_ms: 3500, text: 'Checking the logs.' },
  tool('t3', 3, 'get_decoded_logs', 3600, 5000),
  { kind: 'report', id: 'report', at_ms: 6000 },
];

test('before the first tool the stage is waiting', () => {
  assert.deepEqual(stageAt(STEPS, 50), { step: null, note: 'Starting with the overview.', status: 'waiting' });
});

test('the stage shows the latest tool, its state and the reason the agent gave before it', () => {
  assert.deepEqual(stageAt(STEPS, 500), { step: STEPS[1], note: 'Starting with the overview.', status: 'running' });
  assert.deepEqual(stageAt(STEPS, 3550), { step: STEPS[2], note: 'Checking the logs.', status: 'done' });
  assert.deepEqual(stageAt(STEPS, 4000), { step: STEPS[4], note: 'Checking the logs.', status: 'running' });
});

test('at the end the stage reports the answer', () => {
  assert.equal(stageAt(STEPS, 6000).status, 'answer');
});

test('money is known once balance changes have come back, or at the answer', () => {
  assert.equal(isMoneyKnown(STEPS, 2999), false);
  assert.equal(isMoneyKnown(STEPS, 3000), true);
  const noBalances = STEPS.filter((s) => s.id !== 't2');
  assert.equal(isMoneyKnown(noBalances, 5999), false);
  assert.equal(isMoneyKnown(noBalances, 6000), true);
});

test('the track has one equal section per call, then one for writing the answer', () => {
  const segs = segmentsFor(STEPS, 6000);
  assert.deepEqual(segs.map((g) => [g.ids, g.startMs, g.endMs, g.x0, g.x1]), [
    [['t1'], 0, 1000, 0, 0.25],
    [['t2'], 1000, 3600, 0.25, 0.5],
    [['t3'], 3600, 5000, 0.5, 0.75],
    [[], 5000, 6000, 0.75, 1],
  ]);
  assert.equal(segs.at(-1)!.kind, 'answer');
});

test('calls the agent made together share one section', () => {
  const steps: Step[] = [tool('a', 1, 'get_transaction', 0, 500), tool('b', 2, 'get_balance_changes', 100, 800), tool('c', 3, 'get_decoded_logs', 2000, 2100), { kind: 'report', id: 'report', at_ms: 3000 }];
  const segs = segmentsFor(steps, 3000);
  assert.deepEqual(segs.map((g) => [g.ids, g.startMs, g.endMs]), [[['a', 'b'], 0, 2000], [['c'], 2000, 2100], [[], 2100, 3000]]);
});

test('time maps to a position on the track and back', () => {
  const segs = segmentsFor(STEPS, 6000);
  assert.equal(toX(segs, 500), 0.125);
  assert.equal(toX(segs, 3600), 0.5);
  assert.equal(toX(segs, 5500), 0.875);
  assert.equal(toX(segs, 6000), 1);
  assert.equal(toMs(segs, 0.875), 5500);
  assert.equal(toMs(segs, 0), 0);
  assert.equal(toMs(segs, 1), 6000);
});

test('a run with no calls is one answer section', () => {
  const segs = segmentsFor([{ kind: 'report', id: 'report', at_ms: 400 }], 400);
  assert.deepEqual(segs.map((g) => [g.kind, g.startMs, g.endMs, g.x0, g.x1]), [['answer', 0, 400, 0, 1]]);
});

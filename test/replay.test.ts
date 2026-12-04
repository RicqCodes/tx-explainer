import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTimeline, evidenceStepId, parseRun, stepStatus } from '../web/lib/replay.ts';

const run = (events: unknown[], extra: Record<string, unknown> = {}) => ({
  case: 'swap', chain: 'ethereum', hash: '0x' + '1'.repeat(64), model: 'm', recorded_at: '2026-12-04T13:30:19.902Z',
  duration_ms: 1000, outcome: 'report', detail: 'ok', report: null, usage: null, cost_usd: 0.05, events, ...extra,
});
const call = (id: string, name: string, at_ms?: number) => ({ type: 'tool_call', id, name, input: { chain: 'ethereum', hash: '0xabc', cursor: null, event: 'Transfer' }, ...(at_ms === undefined ? {} : { at_ms }) });
const result = (id: string, name: string, at_ms?: number, isError = false) => ({ type: 'tool_result', id, name, summary: `${name} done`, isError, output: '{"ok":1}', ...(at_ms === undefined ? {} : { at_ms }) });

test('pairs calls with results, keeps notes, drops usage, and ends with the report', () => {
  const t = buildTimeline(parseRun(run([
    { type: 'usage', usage: {}, at_ms: 0 },
    { type: 'note', text: 'Start with the overview.', at_ms: 10 },
    call('a', 'get_transaction', 20), result('a', 'get_transaction', 120),
    call('b', 'get_balance_changes', 130), result('b', 'get_balance_changes', 400),
  ])));
  assert.deepEqual(t.steps.map((s) => s.kind), ['note', 'tool', 'tool', 'report']);
  const first = t.steps[1]!;
  assert.ok(first.kind === 'tool');
  assert.equal(first.n, 1);
  assert.equal(first.done_ms, 120);
  assert.deepEqual(first.args, { event: 'Transfer' });
  assert.equal(t.steps.at(-1)!.at_ms, 1000);
});

test('old runs without timestamps get even pacing across the duration', () => {
  const t = buildTimeline(parseRun(run([call('a', 'get_transaction'), result('a', 'get_transaction'), call('b', 'get_balance_changes'), result('b', 'get_balance_changes')])));
  const tools = t.steps.filter((s) => s.kind === 'tool');
  assert.deepEqual(tools.map((s) => [s.at_ms, s.kind === 'tool' && s.done_ms]), [[0, 333], [667, 1000]]);
});

test('step status follows the replay clock', () => {
  const t = buildTimeline(parseRun(run([call('a', 'get_transaction', 100), result('a', 'get_transaction', 300)])));
  const step = t.steps[0]!;
  assert.equal(stepStatus(step, 50), 'hidden');
  assert.equal(stepStatus(step, 200), 'running');
  assert.equal(stepStatus(step, 300), 'done');
});

test('report rows link to the last successful get_balance_changes step', () => {
  const t = buildTimeline(parseRun(run([
    call('a', 'get_balance_changes', 1), result('a', 'get_balance_changes', 2, true),
    call('b', 'get_balance_changes', 3), result('b', 'get_balance_changes', 4),
  ])));
  assert.equal(evidenceStepId(t.steps), 'b');
});

test('a real recorded run parses and builds a timeline', () => {
  const raw = JSON.parse(readFileSync(new URL('../eval/runs/2026-12-04T13-30-19-902Z/exploit.json', import.meta.url), 'utf8'));
  const t = buildTimeline(parseRun(raw));
  assert.ok(t.steps.filter((s) => s.kind === 'tool').length >= 3);
  assert.equal(t.steps.at(-1)!.kind, 'report');
});

test('malformed run files are rejected, not rendered', () => {
  assert.throws(() => parseRun({ case: 'x' }));
});

test('runs recorded before headlines existed get one from the summary, and a null role', () => {
  const raw = JSON.parse(readFileSync(new URL('../eval/runs/2026-12-04T13-30-19-902Z/revert.json', import.meta.url), 'utf8'));
  const run = parseRun(raw);
  assert.ok(run.report);
  assert.ok(run.report.headline.length > 10 && run.report.headline.length <= 160);
  assert.ok(run.report.summary.startsWith(run.report.headline.replace(/…$/, '')));
  assert.ok(run.report.movements.every((m) => m.role === null));
});

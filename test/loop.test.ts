import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { replayFetcher, type HttpResult } from '../src/chain/http.ts';
import { makeContext } from '../src/tools/context.ts';
import { runAgent, type AgentEvent } from '../src/agent/loop.ts';
import { toolDefs } from '../src/agent/tools.ts';
import { ZERO_USAGE, type ModelBackend, type ModelStep, type ToolResult } from '../src/agent/model.ts';
import { CASES } from './cases.ts';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/swap.json', import.meta.url), 'utf8')) as Record<string, HttpResult>;
const ctx = () => makeContext('ethereum', replayFetcher(fixtures));
const usage = { ...ZERO_USAGE, inputTokens: 1000, outputTokens: 100 };
const step = (s: Partial<ModelStep>): ModelStep => ({ stopReason: 'tool_use', notes: [], text: '', toolCalls: [], usage, refusalCategory: null, ...s });

const REPORT = {
  headline: 'Someone sold TRIA for USDT.',
  summary: 'Sold TRIA for USDT.',
  category: 'swap',
  movements: [{ address: '0x8bb88a3eafd6ba0b6cce254c0c447c4cf5860afe', label: null, role: null, asset: 'USDT', token_address: '0xdac17f958d2ee523a2206206994597c13d831ec7', amount: '282.770408', usd: 282.36 }],
  suspicious: [],
  confidence: 'high',
};

function scripted(steps: ModelStep[], seen: ToolResult[][] = []): ModelBackend {
  return {
    name: 'scripted',
    costUsd: (u) => u.inputTokens / 1e6,
    start: () => {
      let i = 0;
      return {
        step: async () => steps[i++] ?? step({ stopReason: 'end_turn', text: 'out of script' }),
        addToolResults: (r) => {
          seen.push([...r]);
        },
      };
    },
  };
}

test('runs tools, feeds results back, and returns the submitted report', async () => {
  const seen: ToolResult[][] = [];
  const events: AgentEvent[] = [];
  const backend = scripted(
    [
      step({ notes: ['Start with the overview.'], toolCalls: [{ id: 't1', name: 'get_transaction', input: { chain: 'ethereum', hash: CASES.swap } }] }),
      step({ toolCalls: [{ id: 't2', name: 'get_balance_changes', input: { chain: 'ethereum', hash: CASES.swap } }] }),
      step({ toolCalls: [{ id: 't3', name: 'submit_report', input: REPORT }] }),
    ],
    seen,
  );
  const r = await runAgent(backend, ctx(), CASES.swap, (e) => events.push(e));
  assert.equal(r.outcome, 'report');
  assert.equal(r.report?.category, 'swap');
  assert.equal(seen.length, 2);
  assert.equal(seen[0]![0]!.isError, false);
  assert.match(seen[0]![0]!.content, /"status":"success"/);
  const summaries = events.flatMap((e) => (e.type === 'tool_result' ? [e.summary] : []));
  assert.deepEqual(summaries, ['success, execute, 4 logs', '4 balance changes in 2 assets, 0 flags']);
  assert.equal(r.usage.inputTokens, 3000);
});

test('bad tool input and an invalid report come back as errors, not crashes', async () => {
  const seen: ToolResult[][] = [];
  const backend = scripted(
    [
      step({ toolCalls: [{ id: 'a', name: 'get_transaction', input: { chain: 'ethereum', hash: '0x12' } }] }),
      step({ toolCalls: [{ id: 'b', name: 'submit_report', input: { summary: 'x' } }] }),
      step({ stopReason: 'end_turn', text: 'plain text answer' }),
    ],
    seen,
  );
  const r = await runAgent(backend, ctx(), CASES.swap);
  assert.equal(seen[0]![0]!.isError, true);
  assert.match(seen[0]![0]!.content, /64 hex/);
  assert.equal(seen[1]![0]!.isError, true);
  assert.equal(r.outcome, 'text_fallback');
  assert.equal(r.text, 'plain text answer');
});

test('a refusal ends the run cleanly with no retry', async () => {
  const r = await runAgent(scripted([step({ stopReason: 'refusal', refusalCategory: 'cyber' })]), ctx(), CASES.swap);
  assert.equal(r.outcome, 'refusal');
  assert.match(r.detail, /declined.*cyber/);
});

test('tool call cap stops the run', async () => {
  const call = { id: 'x', name: 'get_transaction', input: { chain: 'ethereum', hash: CASES.swap } };
  const steps = Array.from({ length: 5 }, () => step({ toolCalls: [call] }));
  const r = await runAgent(scripted(steps), ctx(), CASES.swap, undefined, { maxToolCalls: 2, maxInputTokens: 1e9, maxMs: 60_000 });
  assert.equal(r.outcome, 'limit');
});

test('every tool schema is strict: no extra properties allowed', () => {
  for (const def of toolDefs()) assert.equal(def.inputSchema.additionalProperties, false, def.name);
});

test('a report whose amounts do not match the tools is sent back, then accepted once fixed', async () => {
  const seen: ToolResult[][] = [];
  const wrong = { ...REPORT, movements: [{ ...REPORT.movements[0]!, amount: '283' }] };
  const backend = scripted(
    [
      step({ toolCalls: [{ id: 'b', name: 'get_balance_changes', input: { chain: 'ethereum', hash: CASES.swap } }] }),
      step({ toolCalls: [{ id: 'r1', name: 'submit_report', input: wrong }] }),
      step({ toolCalls: [{ id: 'r2', name: 'submit_report', input: REPORT }] }),
    ],
    seen,
  );
  const r = await runAgent(backend, ctx(), CASES.swap);
  assert.match(seen[1]![0]!.content, /does not match/);
  assert.equal(r.outcome, 'report');
  assert.equal(r.report?.movements[0]?.usd, 282.36);
});

test('a report sent in the same step as get_balance_changes is checked against that output', async () => {
  const r = await runAgent(scripted([
    step({ toolCalls: [
      { id: 'b', name: 'get_balance_changes', input: { chain: 'ethereum', hash: CASES.swap } },
      { id: 'r', name: 'submit_report', input: REPORT },
    ] }),
  ]), ctx(), CASES.swap);
  assert.equal(r.outcome, 'report');
});

test('balance changes for a different tx cannot back the report', async () => {
  const seen: ToolResult[][] = [];
  const other = '0x' + 'ab'.repeat(32);
  const backend = scripted([
    step({ toolCalls: [{ id: 'b', name: 'get_balance_changes', input: { chain: 'ethereum', hash: CASES.swap } }] }),
    step({ toolCalls: [{ id: 'r', name: 'submit_report', input: REPORT }] }),
  ], seen);
  const r = await runAgent(backend, ctx(), other);
  assert.notEqual(r.outcome, 'report');
  assert.match(seen[1]![0]!.content, /get_balance_changes was not called/);
});

// Strict tool schemas reject these keywords with a 400 before the model runs.
test('no tool schema uses keywords strict mode does not support', () => {
  const text = JSON.stringify(toolDefs().map((d) => d.inputSchema));
  for (const word of ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'pattern', 'minLength', 'maxLength', 'format']) {
    assert.ok(!text.includes(`"${word}"`), word);
  }
});

test('every recorded event carries a non-decreasing at_ms for replay pacing', async () => {
  const r = await runAgent(scripted([
    step({ toolCalls: [{ id: 't1', name: 'get_transaction', input: { chain: 'ethereum', hash: CASES.swap } }] }),
    step({ stopReason: 'end_turn', text: 'done' }),
  ]), ctx(), CASES.swap);
  assert.ok(r.events.length > 2);
  const times = r.events.map((e) => e.at_ms);
  assert.ok(times.every((t, i) => Number.isInteger(t) && t >= 0 && (i === 0 || t >= times[i - 1]!)));
});

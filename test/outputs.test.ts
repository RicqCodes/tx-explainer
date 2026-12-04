import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { argText, parseToolOutput } from '../web/lib/outputs.ts';
import { buildTimeline, parseRun } from '../web/lib/replay.ts';

// A committed older run: stable input for parser tests, recorded before at_ms, headline and role existed.
const OLD_RUN = '../eval/runs/2026-12-04T13-30-19-902Z';
const load = (name: string) => buildTimeline(parseRun(JSON.parse(readFileSync(new URL(`${OLD_RUN}/${name}.json`, import.meta.url), 'utf8'))));
const loadPublished = (name: string) => buildTimeline(parseRun(JSON.parse(readFileSync(new URL(`../web/replays/${name}.json`, import.meta.url), 'utf8'))));

test('every tool output in the recorded replays parses into a structured view', () => {
  for (const name of ['exploit', 'liquidation', 'swap', 'revert', 'bybit', 'nomad']) {
    for (const s of load(name).steps) {
      if (s.kind !== 'tool' || !s.output || s.isError || s.name === 'submit_report') continue;
      const parsed = parseToolOutput(s.name, s.output);
      assert.notEqual(parsed.kind, 'raw', `${name} step ${s.n} ${s.name}`);
    }
  }
});

test('the trace view keeps depth, type, names and revert flags', () => {
  const step = load('exploit').steps.find((s) => s.kind === 'tool' && s.name === 'get_call_trace');
  assert.ok(step && step.kind === 'tool');
  const parsed = parseToolOutput(step.name, step.output!);
  assert.equal(parsed.kind, 'trace');
  assert.ok(parsed.kind === 'trace' && parsed.data.entries.some((e) => e.function === 'flashLoan'));
});

test('cut or non-JSON output falls back to raw text', () => {
  assert.equal(parseToolOutput('get_transaction', '{"status": "succ… [cut at 12000 chars]').kind, 'raw');
  assert.equal(parseToolOutput('get_transaction', 'Tool failed: boom').kind, 'raw');
});

test('log args read as amounts and short addresses', () => {
  assert.equal(argText({ amount: '-282.770408', symbol: 'USDT', token_address: '0xdac17f958d2ee523a2206206994597c13d831ec7' }), '−282.7704… USDT');
  assert.equal(argText('0xdac17f958d2ee523a2206206994597c13d831ec7'), '0xdac1…1ec7');
  assert.equal(argText(true), 'true');
});

test('timelines know whether their timing is real or spread evenly', () => {
  assert.equal(load('exploit').timed, false);
  for (const name of ['swap', 'liquidation', 'exploit', 'revert']) assert.equal(loadPublished(name).timed, true, name);
});

test('each tool result reads as a plain sentence', async () => {
  const { describeOutput } = await import('../web/lib/outputs.ts');
  const steps = load('exploit').steps.filter((s) => s.kind === 'tool' && s.output && !s.isError);
  const lines = steps.map((s) => (s.kind === 'tool' ? describeOutput(s.name, s.output!, s.summary ?? '') : ''));
  assert.match(lines[0]!, /^Succeeded\. It called an unknown function on an unverified contract and produced 56 events\.$/);
  assert.match(lines.find((l) => l.includes('balance'))!, /^11 balances changed, across 4 tokens\.$/);
  assert.ok(lines.every((l) => /^[A-Z0-9].*\.$/.test(l)), lines.join(' | '));
  assert.equal(describeOutput('get_transaction', 'Tool failed: boom', 'tool failed'), 'tool failed');
});

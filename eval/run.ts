import { mkdir, writeFile } from 'node:fs/promises';
import { networkFetcher } from '../src/chain/http.ts';
import { makeContext } from '../src/tools/context.ts';
import { anthropicBackend } from '../src/agent/anthropic.ts';
import { runAgent, type RunResult } from '../src/agent/loop.ts';
import { ZERO_USAGE } from '../src/agent/model.ts';
import { EVAL_CASES } from './cases.ts';
import { gradeRun } from './grade.ts';

// Paid: every case is a live model run. Each run is saved as a JSON event log, which
// doubles as the replay source for the demo page.
async function main() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // Keys may come from the shell.
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set.');
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const cases = only.length ? EVAL_CASES.filter((c) => only.includes(c.name)) : EVAL_CASES;
  if (cases.length === 0) throw new Error(`No such case. Known: ${EVAL_CASES.map((c) => c.name).join(', ')}`);

  const backend = anthropicBackend(apiKey, 'medium');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = new URL(`./runs/${stamp}/`, import.meta.url);
  await mkdir(dir, { recursive: true });
  let total = 0;
  let passed = 0;

  for (const c of cases) {
    const ctx = makeContext(c.chain, networkFetcher, process.env.ETHERSCAN_API_KEY || undefined);
    const started = Date.now();
    const result: RunResult = await runAgent(backend, ctx, c.hash).catch((err: Error) => ({
      outcome: 'error', report: null, text: '', detail: err.message, usage: ZERO_USAGE, costUsd: 0, events: [],
    }));
    const grade = gradeRun(c, result.outcome, result.report);
    total += result.costUsd;
    passed += grade.passed ? 1 : 0;
    const toolCalls = result.events.filter((e) => e.type === 'tool_call').length;
    const record = {
      case: c.name,
      chain: c.chain,
      hash: c.hash,
      model: backend.name,
      recorded_at: new Date().toISOString(),
      duration_ms: Date.now() - started,
      outcome: result.outcome,
      detail: result.detail,
      report: result.report,
      text: result.text,
      usage: result.usage,
      cost_usd: result.costUsd,
      grade,
      events: result.events,
    };
    await writeFile(new URL(`${c.name}.json`, dir), `${JSON.stringify(record, null, 1)}\n`);
    const failed = grade.checks.filter((x) => !x.ok).map((x) => x.name);
    console.log(`${grade.passed ? 'PASS' : 'FAIL'}  ${c.name.padEnd(12)} ${String(toolCalls).padStart(2)} tools  $${result.costUsd.toFixed(3)}  ${failed.join('; ')}`);
  }
  console.log(`\n${passed}/${cases.length} passed. Total cost about $${total.toFixed(2)}. Runs saved in eval/runs/${stamp}/`);
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});

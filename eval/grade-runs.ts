import { readdir, readFile, writeFile } from 'node:fs/promises';
import type { Report } from '../src/agent/report.ts';
import { EVAL_CASES } from './cases.ts';
import { anthropicJudge } from './judge-anthropic.ts';
import { CRITERIA, gradeNarrative, type NarrativeGrade } from './narrative.ts';

const RUNS = new URL('./runs/', import.meta.url);

async function latestRunDir(): Promise<string> {
  const dirs = (await readdir(RUNS, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const last = dirs.at(-1);
  if (!last) throw new Error('No runs in eval/runs. Run npm run eval first.');
  return last;
}

// Paid: one judge call per saved run. Grades existing runs; does not rerun the agent.
async function main() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // Keys may come from the shell.
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set.');
  const stamp = (process.argv[2] ?? (await latestRunDir())).replace(/^.*runs\//, '').replace(/\/$/, '');
  const dir = new URL(`${stamp}/`, RUNS);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && !f.endsWith('.narrative.json')).sort();
  const { judge, model, spentUsd } = anthropicJudge(apiKey);
  let passed = 0;

  for (const file of files) {
    const run = JSON.parse(await readFile(new URL(file, dir), 'utf8')) as { case: string; report: Report | null };
    const c = EVAL_CASES.find((x) => x.name === run.case);
    if (!c) continue;
    const grade: NarrativeGrade = run.report
      ? await gradeNarrative(judge, c, run.report).catch((err: Error) => ({ judgement: null, passed: false, failures: [err.message] }))
      : { judgement: null, passed: false, failures: ['no structured report to grade'] };
    passed += grade.passed ? 1 : 0;
    const record = { case: c.name, judge: model, graded_at: new Date().toISOString(), ...grade };
    await writeFile(new URL(file.replace(/\.json$/, '.narrative.json'), dir), `${JSON.stringify(record, null, 1)}\n`);
    const scores = grade.judgement ? CRITERIA.map((k) => `${k.slice(0, 4)} ${grade.judgement!.criteria[k].score}`).join('  ') : '';
    const missed = grade.judgement?.missed_key_points.length ? `  missed ${grade.judgement.missed_key_points.length}` : '';
    console.log(`${grade.passed ? 'PASS' : 'FAIL'}  ${c.name.padEnd(15)} ${scores}${missed}  ${grade.failures.join('; ')}`);
  }
  console.log(`\n${passed}/${files.length} narratives passed. Judge cost about $${spentUsd().toFixed(2)}. Saved as *.narrative.json in eval/runs/${stamp}/`);
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});

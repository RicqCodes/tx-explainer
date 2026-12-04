import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseRun } from '../web/lib/replay.ts';

const RUNS = new URL('../eval/runs/', import.meta.url);
const OUT = new URL('../web/replays/', import.meta.url);

// Copies one eval run's logs into the web app as replays. Only runs with a report are published.
async function main() {
  const stamps = (await readdir(RUNS, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const stamp = process.argv[2] ?? stamps.at(-1);
  if (!stamp) throw new Error('No eval runs to publish.');
  const dir = new URL(`${stamp}/`, RUNS);
  await mkdir(OUT, { recursive: true });
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && !f.endsWith('.narrative.json'));
  let published = 0;
  for (const f of files) {
    const run = parseRun(JSON.parse(await readFile(new URL(f, dir), 'utf8')));
    if (run.outcome !== 'report' || !run.report) {
      console.log(`skip ${run.case}: ${run.outcome}`);
      continue;
    }
    await writeFile(new URL(`${run.case}.json`, OUT), `${JSON.stringify(run)}\n`);
    published += 1;
  }
  console.log(`Published ${published} replays from eval/runs/${stamp} to web/replays/`);
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});

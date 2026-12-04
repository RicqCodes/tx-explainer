import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseRun, type Run } from './replay.ts';

const DIR = path.join(process.cwd(), 'web', 'replays');
const NAME = /^[a-z0-9-]+$/;

export async function replayNames(): Promise<string[]> {
  const files = await readdir(DIR);
  return files.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((n) => NAME.test(n)).sort();
}

// Names come from the URL, so only known, well-formed names reach the filesystem.
export async function loadReplay(name: string): Promise<Run | null> {
  if (!NAME.test(name) || !(await replayNames()).includes(name)) return null;
  return parseRun(JSON.parse(await readFile(path.join(DIR, `${name}.json`), 'utf8')));
}

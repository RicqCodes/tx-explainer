import { networkFetcher } from './chain/http.ts';
import { CHAIN_NAMES, type ChainName } from './chain/config.ts';
import { makeContext } from './tools/context.ts';
import { TOOLS } from './agent/tools.ts';
import { anthropicBackend } from './agent/anthropic.ts';
import { runAgent, type AgentEvent } from './agent/loop.ts';
import { renderReport } from './agent/report.ts';

// Report text is built from chain data; never let it drive the terminal.
const safe = (s: string) => s.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '?');

const USAGE = 'usage: node src/cli.ts <tx-hash> [--chain ethereum] [--tools-only] [--effort low|medium|high]';

function parseArgs(argv: string[]) {
  const hash = argv.find((a) => a.startsWith('0x'));
  const flag = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const chain = (flag('--chain') ?? 'ethereum') as ChainName;
  const effort = (flag('--effort') ?? 'medium') as 'low' | 'medium' | 'high';
  if (!hash || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error(`Expected a 32-byte tx hash.\n${USAGE}`);
  if (!CHAIN_NAMES.includes(chain)) throw new Error(`Unknown chain ${chain}. Supported: ${CHAIN_NAMES.join(', ')}`);
  if (!['low', 'medium', 'high'].includes(effort)) throw new Error(`Bad --effort.\n${USAGE}`);
  return { hash: hash.toLowerCase(), chain, effort, toolsOnly: argv.includes('--tools-only') };
}

function printEvent(e: AgentEvent) {
  if (e.type === 'note') console.log(`  · ${safe(e.text.replace(/\s+/g, ' ').slice(0, 200))}`);
  if (e.type === 'tool_call') console.log(`→ ${safe(e.name)} ${safe(JSON.stringify(e.input))}`);
  if (e.type === 'tool_result') console.log(`  ${e.isError ? '✗' : '✓'} ${safe(e.summary)}`);
}

async function main() {
  const { hash, chain, effort, toolsOnly } = parseArgs(process.argv.slice(2));
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env is fine; keys may come from the shell.
  }
  const ctx = makeContext(chain, networkFetcher, process.env.ETHERSCAN_API_KEY || undefined);

  // Validate before spending anything on the model.
  const tx = await ctx.rpc<unknown>('eth_getTransactionByHash', [hash]);
  if (!tx) throw new Error(`Transaction ${hash} not found on ${chain}.`);

  if (toolsOnly) {
    for (const t of TOOLS) {
      // Every optional tool input, set to null (its default).
      const input = { chain, hash, address: null, event: null, cursor: null, max_depth: null, focus_address: null, include_static: null };
      try {
        const out = await t.run(ctx, input);
        console.log(`\n## ${t.name}: ${t.summarize(out)}\n${JSON.stringify(out, null, 1)}`);
      } catch (err) {
        // Tools that need an address or selector have nothing to run on here.
        console.log(`\n## ${t.name}: skipped (${(err as Error).message})`);
      }
    }
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set. Use this project\'s own key (see .env.example), or run with --tools-only.');
  const backend = anthropicBackend(apiKey, effort);
  console.log(`Explaining ${hash} on ${chain} with ${backend.name}\n`);
  const result = await runAgent(backend, ctx, hash, printEvent);

  console.log('\n' + '─'.repeat(88));
  if (result.report) console.log(safe(renderReport(result.report)));
  else console.log(safe(`No structured report (${result.outcome}): ${result.detail}${result.text ? `\n\n${result.text}` : ''}`));
  const u = result.usage;
  console.log(`\nTokens: ${u.inputTokens} in, ${u.cacheReadTokens} cache read, ${u.cacheWriteTokens} cache write, ${u.outputTokens} out. Cost about $${result.costUsd.toFixed(3)}.`);
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});

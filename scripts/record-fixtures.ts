import { writeFile } from 'node:fs/promises';
import { networkFetcher, recordingFetcher, type HttpResult } from '../src/chain/http.ts';
import { makeContext } from '../src/tools/context.ts';
import { getTransaction } from '../src/tools/get-transaction.ts';
import { getDecodedLogs } from '../src/tools/get-decoded-logs.ts';
import { getBalanceChanges } from '../src/tools/get-balance-changes.ts';
import { getCallTrace } from '../src/tools/get-call-trace.ts';
import { getContractInfo } from '../src/tools/get-contract-info.ts';
import { TOOLS } from '../src/agent/tools.ts';
import { CASES, type CaseName } from '../test/cases.ts';

// Records every HTTP response the tools make, once, so tests never hit the network.
// Etherscan is left out on purpose: fixtures must not depend on a personal key.
async function record(name: CaseName, hash: string) {
  const store = new Map<string, HttpResult>();
  const ctx = makeContext('ethereum', recordingFetcher(networkFetcher, store));
  const tx = await getTransaction(ctx, hash);
  const target = 'to' in tx && tx.to ? tx.to.address : null;
  const outputs: Record<string, unknown> = {
    get_transaction: tx,
    get_decoded_logs: await getDecodedLogs(ctx, hash),
    get_balance_changes: await getBalanceChanges(ctx, hash),
    get_call_trace: await getCallTrace(ctx, hash),
    ...(target ? { get_contract_info: await getContractInfo(ctx, target) } : {}),
  };
  const sorted = Object.fromEntries([...store.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const text = JSON.stringify(sorted);
  const secrets = Object.entries(process.env).filter(([k, v]) => /KEY|TOKEN|SECRET/i.test(k) && v && v.length >= 12);
  const leaked = secrets.find(([, v]) => text.includes(v!));
  if (leaked) throw new Error(`Refusing to write fixture: it contains the value of ${leaked[0]}`);
  await writeFile(new URL(`../test/fixtures/${name}.json`, import.meta.url), `${JSON.stringify(sorted, null, 1)}\n`);
  console.log(`# ${name}: ${store.size} responses recorded`);
  for (const [name, out] of Object.entries(outputs)) {
    console.log(`  ${name}: ${TOOLS.find((t) => t.name === name)?.summarize(out) ?? ''}`);
  }
}

const only = process.argv[2] as CaseName | undefined;
for (const [name, hash] of Object.entries(CASES) as [CaseName, string][]) {
  if (!only || only === name) await record(name, hash);
}

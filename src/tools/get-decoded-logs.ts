import { decodeLog } from '../decode/logs.ts';
import { cleanText, type Plain } from '../decode/format.ts';
import type { ToolContext } from './context.ts';
import { fetchTxBundle } from './fetch-tx.ts';

export const LOG_PAGE_SIZE = 25;

export type LogFilter = { address?: string | null; event?: string | null; cursor?: string | null };

export async function getDecodedLogs(ctx: ToolContext, hash: string, filter: LogFilter = {}) {
  const bundle = await fetchTxBundle(ctx, hash);
  if (!bundle) return { error: `Transaction ${hash} not found on ${ctx.chain}` };
  const byAddress = filter.address ? bundle.receipt.logs.filter((l) => l.address.toLowerCase() === filter.address!.toLowerCase()) : bundle.receipt.logs;
  const decoded = await Promise.all(byAddress.map((l) => decodeLog(ctx, l).catch((err: Error) => ({
    index: Number(l.logIndex),
    address: l.address.toLowerCase(),
    label: null,
    event: 'decode_failed',
    signature: null,
    source: 'unknown' as const,
    args: { error: cleanText(err.message, 120) } as Record<string, Plain>,
  }))));
  const matching = filter.event ? decoded.filter((d) => d.event.toLowerCase() === filter.event!.toLowerCase()) : decoded;
  const start = Number(filter.cursor ?? 0) || 0;
  const page = matching.slice(start, start + LOG_PAGE_SIZE);
  const next = start + LOG_PAGE_SIZE < matching.length ? String(start + LOG_PAGE_SIZE) : null;
  return { total: matching.length, total_in_tx: bundle.receipt.logs.length, logs: page, next_cursor: next };
}

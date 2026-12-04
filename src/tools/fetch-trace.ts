import type { Frame } from '../trace/summarize.ts';
import type { ToolContext } from './context.ts';

// One full trace per tx; every tool sends the same request so the memo fetcher dedupes it.
export async function fetchTrace(ctx: ToolContext, hash: string): Promise<Frame> {
  return ctx.traceRpc<Frame>('debug_traceTransaction', [hash, { tracer: 'callTracer' }]);
}

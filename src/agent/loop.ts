import type { ToolContext } from '../tools/context.ts';
import { addUsage, ZERO_USAGE, type ModelBackend, type ToolCall, type ToolResult, type Usage } from './model.ts';
import { SYSTEM_PROMPT, userMessage } from './prompt.ts';
import { REPORT_SCHEMA, type Report } from './report.ts';
import { checkReport, isBalanceEvidence, type BalanceEvidence } from './evidence.ts';
import { SUBMIT_REPORT, TOOLS, toolDefs } from './tools.ts';

export type Limits = { maxToolCalls: number; maxInputTokens: number; maxMs: number };
export const DEFAULT_LIMITS: Limits = { maxToolCalls: 15, maxInputTokens: 300_000, maxMs: 4 * 60_000 };
const MAX_RESULT_CHARS = 12_000;
const MAX_REPORT_REJECTIONS = 2;

export type AgentEvent =
  | { type: 'note'; text: string }
  | { type: 'tool_call'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; id: string; name: string; summary: string; isError: boolean; output: string }
  | { type: 'usage'; usage: Usage };

export type RunOutcome = 'report' | 'text_fallback' | 'refusal' | 'limit' | 'max_tokens' | 'error';
// Milliseconds since the run started; replays use it to keep the original pacing.
export type TimedEvent = AgentEvent & { at_ms: number };

export type RunResult = { outcome: RunOutcome; report: Report | null; text: string; detail: string; usage: Usage; costUsd: number; events: TimedEvent[] };

export async function runAgent(backend: ModelBackend, ctx: ToolContext, hash: string, onEvent: (e: TimedEvent) => void = () => {}, limits: Limits = DEFAULT_LIMITS): Promise<RunResult> {
  const startedAt = Date.now();
  const events: TimedEvent[] = [];
  const emit = (e: AgentEvent) => {
    const timed: TimedEvent = { ...e, at_ms: Date.now() - startedAt };
    events.push(timed);
    onEvent(timed);
  };
  const session = backend.start(SYSTEM_PROMPT, userMessage(ctx.chain, hash), toolDefs());
  const deadline = Date.now() + limits.maxMs;
  let usage = ZERO_USAGE;
  let toolCalls = 0;
  let rejectedReports = 0;
  const evidence: BalanceEvidence[] = [];
  const finish = (outcome: RunOutcome, detail: string, report: Report | null = null, text = ''): RunResult => ({
    outcome, report, text, detail, usage, costUsd: backend.costUsd(usage), events,
  });

  while (true) {
    if (Date.now() > deadline) return finish('limit', `time limit ${limits.maxMs / 1000}s reached`);
    if (usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens > limits.maxInputTokens) return finish('limit', 'input token limit reached');

    let step;
    try {
      step = await session.step(AbortSignal.timeout(Math.max(1, deadline - Date.now())));
    } catch (err) {
      if ((err as Error).name === 'TimeoutError' || (err as Error).name === 'AbortError') return finish('limit', `time limit ${limits.maxMs / 1000}s reached`);
      throw err;
    }
    usage = addUsage(usage, step.usage);
    emit({ type: 'usage', usage: step.usage });
    for (const note of step.notes) emit({ type: 'note', text: note });
    if (step.text.trim() && step.toolCalls.length) emit({ type: 'note', text: step.text.trim() });

    if (step.stopReason === 'refusal') {
      return finish('refusal', `The model declined to write the narrative for this transaction${step.refusalCategory ? ` (${step.refusalCategory})` : ''}.`);
    }
    if (step.toolCalls.length === 0) {
      if (step.stopReason === 'max_tokens') return finish('max_tokens', 'response hit max_tokens', null, step.text);
      return finish('text_fallback', 'model ended without submit_report', null, step.text);
    }

    const others = step.toolCalls.filter((c) => c.name !== SUBMIT_REPORT);
    toolCalls += others.length;
    if (toolCalls > limits.maxToolCalls) return finish('limit', `tool call limit ${limits.maxToolCalls} reached`);
    // Other tools in the same step run first, so a report sent alongside get_balance_changes sees its rows.
    const otherResults = await Promise.all(others.map((c) => execute(ctx, c, emit, hash, evidence)));

    const submit = step.toolCalls.find((c) => c.name === SUBMIT_REPORT);
    const verdict = submit ? reviewReport(submit.input, evidence) : null;
    if (verdict?.report) return finish('report', 'ok', verdict.report);
    if (verdict) {
      rejectedReports += 1;
      if (rejectedReports > MAX_REPORT_REJECTIONS) return finish('limit', `submit_report kept failing checks: ${verdict.error}`);
    }
    const rejection = submit && verdict ? [rejectReport(submit, verdict.error ?? 'invalid', emit)] : [];
    const byId = new Map([...otherResults, ...rejection].map((r) => [r.id, r]));
    session.addToolResults(step.toolCalls.map((c) => byId.get(c.id)!));
  }
}

function rejectReport(call: ToolCall, error: string, emit: (e: AgentEvent) => void): ToolResult {
  const content = `Report rejected: ${error} Fix it and call submit_report again.`;
  emit({ type: 'tool_call', id: call.id, name: call.name, input: call.input });
  emit({ type: 'tool_result', id: call.id, name: call.name, summary: 'report rejected', isError: true, output: content });
  return { id: call.id, content, isError: true };
}

type Verdict = { report: Report; error: null } | { report: null; error: string };

function reviewReport(input: unknown, evidence: readonly BalanceEvidence[]): Verdict {
  const parsed = REPORT_SCHEMA.safeParse(input);
  if (!parsed.success) return { report: null, error: `schema: ${parsed.error.message}` };
  const checked = checkReport(parsed.data, evidence);
  return checked.errors.length ? { report: null, error: checked.errors.join(' ') } : { report: checked.report, error: null };
}

async function execute(ctx: ToolContext, call: ToolCall, emit: (e: AgentEvent) => void, runHash: string, evidence: BalanceEvidence[]): Promise<ToolResult> {
  emit({ type: 'tool_call', id: call.id, name: call.name, input: call.input });
  const done = (content: string, summary: string, isError: boolean): ToolResult => {
    emit({ type: 'tool_result', id: call.id, name: call.name, summary, isError, output: content });
    return { id: call.id, content, isError };
  };
  const tool = TOOLS.find((t) => t.name === call.name);
  if (!tool) return done(`Unknown tool ${call.name}`, 'unknown tool', true);
  const input = tool.schema.safeParse(call.input);
  if (!input.success) return done(`Invalid input: ${input.error.message}`, 'invalid input', true);
  try {
    const output = await tool.run(ctx, input.data);
    // Only rows for this run's tx can back the report.
    const forThisTx = (input.data as { hash?: string }).hash?.toLowerCase() === runHash.toLowerCase();
    if (call.name === 'get_balance_changes' && forThisTx && isBalanceEvidence(output)) evidence.push(output);
    return done(cap(JSON.stringify(output)), tool.summarize(output), false);
  } catch (err) {
    return done(`Tool failed: ${(err as Error).message}`, 'tool failed', true);
  }
}

function cap(text: string): string {
  return text.length <= MAX_RESULT_CHARS ? text : `${text.slice(0, MAX_RESULT_CHARS)}… [cut at ${MAX_RESULT_CHARS} chars; use filters or a cursor]`;
}

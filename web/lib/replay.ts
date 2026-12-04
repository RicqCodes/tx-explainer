import { z } from 'zod';
import { MOVEMENT_SCHEMA, REPORT_SCHEMA } from '../../src/agent/report.ts';

const at = z.number().int().nonnegative().optional();

const EVENT_SCHEMA = z.discriminatedUnion('type', [
  z.looseObject({ type: z.literal('note'), text: z.string(), at_ms: at }),
  z.looseObject({ type: z.literal('tool_call'), id: z.string(), name: z.string(), input: z.unknown(), at_ms: at }),
  z.looseObject({ type: z.literal('tool_result'), id: z.string(), name: z.string(), summary: z.string(), isError: z.boolean(), output: z.string(), at_ms: at }),
  z.looseObject({ type: z.literal('usage'), at_ms: at }),
]);

// Runs recorded before headline and role existed still replay; the page falls back for them.
const MAX_HEADLINE = 160;

function firstSentence(text: string): string {
  const m = /^(.+?[.!?])(\s|$)/s.exec(text.trim());
  const s = (m?.[1] ?? text).trim();
  return s.length > MAX_HEADLINE ? `${s.slice(0, MAX_HEADLINE - 1)}…` : s;
}

const REPLAY_REPORT = REPORT_SCHEMA.extend({
  headline: z.string().optional(),
  movements: z.array(MOVEMENT_SCHEMA.extend({ role: z.string().nullable().optional() })),
}).transform((r) => ({
  ...r,
  headline: r.headline ?? firstSentence(r.summary),
  movements: r.movements.map((m) => ({ ...m, role: m.role ?? null })),
}));

export const RUN_SCHEMA = z.looseObject({
  case: z.string(),
  chain: z.string(),
  hash: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
  model: z.string(),
  recorded_at: z.string(),
  duration_ms: z.number().nonnegative(),
  outcome: z.string(),
  detail: z.string(),
  report: REPLAY_REPORT.nullable(),
  cost_usd: z.number(),
  events: z.array(EVENT_SCHEMA),
});

export type Run = z.infer<typeof RUN_SCHEMA>;
type RunEvent = Run['events'][number];

export type ToolStep = {
  kind: 'tool';
  id: string;
  n: number;
  at_ms: number;
  done_ms: number | null;
  name: string;
  args: Record<string, unknown>;
  summary: string | null;
  isError: boolean;
  output: string | null;
};
export type NoteStep = { kind: 'note'; id: string; at_ms: number; text: string };
export type ReportStep = { kind: 'report'; id: 'report'; at_ms: number };
export type Step = ToolStep | NoteStep | ReportStep;
// timed is false for runs recorded before events carried at_ms; their spacing is synthetic.
export type Timeline = { steps: Step[]; duration_ms: number; timed: boolean };

// Run files are data: validate before rendering anything from them.
export function parseRun(raw: unknown): Run {
  return RUN_SCHEMA.parse(raw);
}

const NOISE_ARGS = new Set(['chain', 'hash']);

function compactArgs(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object') return {};
  return Object.fromEntries(Object.entries(input).filter(([k, v]) => !NOISE_ARGS.has(k) && v !== null && v !== undefined));
}

// Runs recorded before at_ms existed get evenly spread times across the run's duration.
function timesFor(events: readonly RunEvent[], duration: number): number[] {
  if (events.every((e) => e.at_ms !== undefined)) return events.map((e) => e.at_ms!);
  const last = Math.max(events.length - 1, 1);
  return events.map((_, i) => Math.round((i / last) * duration));
}

export function buildTimeline(run: Run): Timeline {
  const events = run.events.filter((e) => e.type !== 'usage');
  const times = timesFor(events, run.duration_ms);
  const results = new Map(events.flatMap((e, i) => (e.type === 'tool_result' ? [[e.id, { e, t: times[i]! }] as const] : [])));
  let n = 0;
  const steps: Step[] = [];
  events.forEach((e, i) => {
    if (e.type === 'note') {
      const prev = steps.at(-1);
      if (e.text.trim() && !(prev?.kind === 'note' && prev.text === e.text)) steps.push({ kind: 'note', id: `note-${i}`, at_ms: times[i]!, text: e.text });
      return;
    }
    if (e.type !== 'tool_call') return;
    const r = results.get(e.id);
    n += 1;
    steps.push({
      kind: 'tool',
      id: e.id,
      n,
      at_ms: times[i]!,
      done_ms: r?.t ?? null,
      name: e.name,
      args: compactArgs(e.input),
      summary: r?.e.type === 'tool_result' ? r.e.summary : null,
      isError: r?.e.type === 'tool_result' ? r.e.isError : false,
      output: r?.e.type === 'tool_result' ? r.e.output : null,
    });
  });
  const end = Math.max(run.duration_ms, ...steps.map((s) => (s.kind === 'tool' ? s.done_ms ?? s.at_ms : s.at_ms)));
  const timed = events.every((e) => e.at_ms !== undefined);
  return { steps: [...steps, { kind: 'report', id: 'report', at_ms: end }], duration_ms: end, timed };
}

export function stepStatus(step: Step, elapsedMs: number): 'hidden' | 'running' | 'done' {
  if (elapsedMs < step.at_ms) return 'hidden';
  if (step.kind === 'tool' && step.done_ms !== null && elapsedMs < step.done_ms) return 'running';
  return 'done';
}

export function evidenceStepId(steps: readonly Step[]): string | null {
  const hit = [...steps].reverse().find((s): s is ToolStep => s.kind === 'tool' && s.name === 'get_balance_changes' && !s.isError && s.output !== null);
  return hit?.id ?? null;
}

import { stepStatus, type NoteStep, type Step, type ToolStep } from './replay.ts';

// Calls that start this close together were made in one turn, so they share a section.
export const GROUP_MS = 300;

export type StageStatus = 'waiting' | 'running' | 'done' | 'answer';
export type Stage = { step: ToolStep | null; note: string | null; status: StageStatus };
export type Segment = { kind: 'tool' | 'answer'; ids: string[]; names: string[]; ns: number[]; startMs: number; endMs: number; x0: number; x1: number };

const isTool = (s: Step): s is ToolStep => s.kind === 'tool';
const isNote = (s: Step): s is NoteStep => s.kind === 'note';

function reachedAnswer(steps: readonly Step[], elapsed: number): boolean {
  const report = steps.find((s) => s.kind === 'report');
  return report !== undefined && elapsed >= report.at_ms;
}

// What the replay shows at a moment: the latest tool call and the agent's latest stated reason.
export function stageAt(steps: readonly Step[], elapsed: number): Stage {
  const started = steps.filter((s) => s.kind !== 'report' && s.at_ms <= elapsed);
  const step = started.filter(isTool).at(-1) ?? null;
  const note = started.filter(isNote).at(-1)?.text ?? null;
  if (reachedAnswer(steps, elapsed)) return { step, note, status: 'answer' };
  if (!step) return { step: null, note, status: 'waiting' };
  return { step, note, status: stepStatus(step, elapsed) === 'running' ? 'running' : 'done' };
}

export function isMoneyKnown(steps: readonly Step[], elapsed: number): boolean {
  if (reachedAnswer(steps, elapsed)) return true;
  return steps.some((s) => isTool(s) && s.name === 'get_balance_changes' && !s.isError && s.done_ms !== null && elapsed >= s.done_ms);
}

function groupCalls(tools: readonly ToolStep[]): ToolStep[][] {
  return tools.reduce<ToolStep[][]>((groups, t) => {
    const last = groups.at(-1);
    if (last && t.at_ms - last[0]!.at_ms <= GROUP_MS) return [...groups.slice(0, -1), [...last, t]];
    return [...groups, [t]];
  }, []);
}

// The track gives each turn of tool calls an equal section, then one for writing the answer.
// Most of a run is the model thinking, so equal sections read better than a true time scale.
export function segmentsFor(steps: readonly Step[], duration: number): Segment[] {
  const total = Math.max(duration, 1);
  const groups = groupCalls(steps.filter(isTool));
  const last = groups.at(-1);
  const answerStart = last ? Math.min(total, Math.max(...last.map((t) => t.done_ms ?? t.at_ms))) : 0;
  const count = groups.length + 1;
  const tools = groups.map((g, i): Segment => {
    const startMs = i === 0 ? 0 : g[0]!.at_ms;
    const endMs = Math.max(startMs, i < groups.length - 1 ? groups[i + 1]![0]!.at_ms : answerStart);
    return { kind: 'tool', ids: g.map((t) => t.id), names: g.map((t) => t.name), ns: g.map((t) => t.n), startMs, endMs, x0: i / count, x1: (i + 1) / count };
  });
  const answer: Segment = { kind: 'answer', ids: [], names: [], ns: [], startMs: answerStart, endMs: total, x0: groups.length / count, x1: 1 };
  return [...tools, answer];
}

function segmentAt<K extends 'startMs' | 'x0'>(segs: readonly Segment[], key: K, value: number): Segment {
  const end = key === 'startMs' ? 'endMs' : 'x1';
  return segs.find((g) => value >= g[key] && value < g[end]) ?? (value < segs[0]![key] ? segs[0]! : segs.at(-1)!);
}

export function toX(segs: readonly Segment[], ms: number): number {
  const g = segmentAt(segs, 'startMs', ms);
  const span = g.endMs - g.startMs;
  const f = span <= 0 ? 1 : Math.min(1, Math.max(0, (ms - g.startMs) / span));
  return g.x0 + (g.x1 - g.x0) * f;
}

export function toMs(segs: readonly Segment[], x: number): number {
  const g = segmentAt(segs, 'x0', x);
  const f = Math.min(1, Math.max(0, (x - g.x0) / (g.x1 - g.x0)));
  return g.startMs + (g.endMs - g.startMs) * f;
}

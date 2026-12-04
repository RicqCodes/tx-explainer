import type { Report } from '../src/agent/report.ts';
import type { RunOutcome } from '../src/agent/loop.ts';
import type { EvalCase, KeyMovement } from './cases.ts';

export type Check = { name: string; ok: boolean; detail?: string };
export type Grade = { passed: boolean; checks: Check[] };

function hasMovement(report: Report, k: KeyMovement): boolean {
  const want = Number(k.amount);
  return report.movements.some((m) => {
    if (m.address.toLowerCase() !== k.address || (m.token_address?.toLowerCase() ?? null) !== k.token_address) return false;
    const got = Number(m.amount.replace(/^\+/, ''));
    return Math.abs(got - want) <= Math.abs(want) * (k.tolerancePct / 100);
  });
}

// Hard facts only; the narrative rubric grader comes later.
export function gradeRun(c: EvalCase, outcome: RunOutcome, report: Report | null): Grade {
  if (outcome !== 'report' || !report) return { passed: false, checks: [{ name: 'structured report', ok: false, detail: outcome }] };
  const said = [report.summary, ...report.suspicious, report.confidence].join('\n');
  const claimed = [report.summary, ...report.suspicious].join('\n');
  const checks: Check[] = [
    { name: 'category', ok: [c.category].flat().includes(report.category), detail: `${report.category} vs ${[c.category].flat().join('|')}` },
    ...c.mustSay.map((p) => {
      const re = new RegExp(p, 'i');
      return { name: `must say ${re}`, ok: re.test(said) };
    }),
    ...c.mustNotSay.map((p) => {
      const re = new RegExp(p, 'i');
      return { name: `must not say ${re}`, ok: !re.test(claimed) };
    }),
    ...c.movements.map((k) => ({ name: `movement ${k.address.slice(0, 10)} ${k.amount}`, ok: hasMovement(report, k) })),
  ];
  return { passed: checks.every((x) => x.ok), checks };
}

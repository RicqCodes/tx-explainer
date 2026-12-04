'use client';

import Link from 'next/link';
import type { Report } from '../../src/agent/report.ts';
import type { Timeline } from '../lib/replay.ts';
import { TimelineView } from './TimelineView.tsx';
import { AnswerTop, MoneySplit } from './AnswerTop.tsx';
import { PartyCards } from './PartyCards.tsx';
import { useReplayClock } from './useReplayClock.ts';

const DEMO_SPEED = 3;
const LOOP_PAUSE_MS = 9000;
const VISIBLE_STEPS = 3;

type Props = { name: string; title: string; report: Report; timeline: Timeline };

// A real recorded run, sped up and looped, so the home page shows the agent working and its answer.
export function MiniReplay({ name, title, report, timeline }: Props) {
  const clock = useReplayClock(timeline.duration_ms, { autoplay: true, speed: DEMO_SPEED, loopPauseMs: LOOP_PAUSE_MS });
  return (
    <section className="example" aria-label={`Example: ${title}`}>
      <p className="example-kicker">Example: {title}</p>
      {clock.done ? (
        <div className="example-answer">
          <AnswerTop report={report} isSmall />
          <MoneySplit report={report} />
          <PartyCards report={report} />
        </div>
      ) : (
        <TimelineView steps={timeline.steps} elapsed={clock.elapsed} timed={timeline.timed} isCompact limit={VISIBLE_STEPS} />
      )}
      <Link className="example-link" href={`/replay/${name}`}>See every step the agent took</Link>
    </section>
  );
}

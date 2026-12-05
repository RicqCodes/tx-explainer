'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import type { Report } from '../../src/agent/report.ts';
import type { Timeline } from '../lib/replay.ts';
import { segmentsFor, stageAt } from '../lib/stage.ts';
import { AnswerTop, MoneySplit } from './AnswerTop.tsx';
import { Scrubber } from './Scrubber.tsx';
import { StagePanel } from './StagePanel.tsx';
import { useReplayClock } from './useReplayClock.ts';

const DEMO_SPEED = 3;
const LOOP_PAUSE_MS = 9000;

type Props = { name: string; title: string; report: Report; timeline: Timeline };

// A real recorded run, sped up and looped, so the home page shows the agent working and its answer.
export function MiniReplay({ name, title, report, timeline }: Props) {
  const clock = useReplayClock(timeline.duration_ms, { autoplay: true, speed: DEMO_SPEED, loopPauseMs: LOOP_PAUSE_MS });
  const segments = useMemo(() => segmentsFor(timeline.steps, timeline.duration_ms), [timeline]);
  return (
    <section className="demo" aria-label={`Example replay: ${title}`}>
      <div className="demo-bar">
        <span className="demo-title">{title}</span>
        <button type="button" className="ghost small" onClick={clock.toggle}>
          {clock.done ? 'Again' : clock.playing ? 'Pause' : 'Play'}
        </button>
      </div>
      <Scrubber segments={segments} elapsed={clock.elapsed} duration={timeline.duration_ms} onSeek={clock.seek} isSmall />
      <div className="demo-body">
        {clock.done ? (
          <div className="demo-answer">
            <AnswerTop report={report} isSmall />
            <MoneySplit report={report} />
          </div>
        ) : (
          <StagePanel stage={stageAt(timeline.steps, clock.elapsed)} isSmall />
        )}
      </div>
      <Link className="demo-link" href={`/replay/${name}`}>Open the full replay</Link>
    </section>
  );
}

'use client';

import { useState } from 'react';
import type { Report } from '../../src/agent/report.ts';
import { stepStatus, type Timeline, type ToolStep } from '../lib/replay.ts';
import { describeOutput } from '../lib/outputs.ts';
import { recordedOn, shortHex } from '../lib/format.ts';
import { TimelineView, TOOL_TITLES } from './TimelineView.tsx';
import { ReportView } from './ReportView.tsx';
import { Stepper } from './Stepper.tsx';
import { useReplayClock } from './useReplayClock.ts';

type Props = {
  title: string;
  hash: string;
  model: string;
  recordedAt: string;
  costUsd: number;
  report: Report;
  timeline: Timeline;
  evidenceId: string | null;
};

const SPEEDS = [1, 4] as const;

function LiveStatus({ current, elapsed }: { current: ToolStep | undefined; elapsed: number }) {
  const running = current && stepStatus(current, elapsed) === 'running';
  const line = !current ? 'Starting…' : running ? 'Working…' : current.output ? describeOutput(current.name, current.output, current.summary ?? '') : current.summary;
  return (
    <section className="live" aria-live="polite">
      <p className="live-kicker">The agent is investigating</p>
      <p className="live-step">{current ? `Step ${current.n}: ${TOOL_TITLES[current.name] ?? current.name}` : 'Getting ready'}</p>
      <p className="live-line">{line}</p>
      <p className="fine">The answer appears here when it finishes.</p>
    </section>
  );
}

export function Player({ title, hash, model, recordedAt, costUsd, report, timeline, evidenceId }: Props) {
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const clock = useReplayClock(timeline.duration_ms, { autoplay: true, speed });
  const started = timeline.steps.filter((s): s is ToolStep => s.kind === 'tool' && stepStatus(s, clock.elapsed) !== 'hidden');

  return (
    <article className="replay">
      <header className="replay-head">
        <p className="crumb"><a href="/">All examples</a></p>
        <h1>{title}</h1>
        <p className="txid">
          Transaction <code title={hash}>{shortHex(hash, 10, 8)}</code>{' '}
          <a href={`https://etherscan.io/tx/${hash}`} rel="noopener noreferrer" target="_blank">View on Etherscan</a>
        </p>
        <Stepper steps={timeline.steps} elapsed={clock.elapsed} isDone={clock.done} />
        <div className="playbar">
          <button type="button" className="primary" onClick={clock.toggle}>{clock.done ? 'Replay' : clock.playing ? 'Pause' : 'Play'}</button>
          {SPEEDS.map((s) => (
            <button type="button" key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}× speed</button>
          ))}
          <button type="button" onClick={clock.finish} disabled={clock.done}>Skip to the answer</button>
          <span className="fine">
            Recorded {recordedOn(recordedAt)} with {model.replace(/ \(.*\)$/, '')}. That run cost ${costUsd.toFixed(2)}; watching it is free.
          </span>
        </div>
      </header>

      <div id="answer">
        {clock.done ? (
          <ReportView report={report} isVisible evidenceId={evidenceId} steps={timeline.steps} />
        ) : (
          <LiveStatus current={started.at(-1)} elapsed={clock.elapsed} />
        )}
      </div>

      <section className="how" aria-labelledby="how-h">
        <h2 id="how-h">How the agent worked it out</h2>
        <TimelineView steps={timeline.steps} elapsed={clock.elapsed} timed={timeline.timed} />
      </section>
    </article>
  );
}

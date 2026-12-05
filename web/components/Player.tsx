'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Report } from '../../src/agent/report.ts';
import { CHAINS, explorerTxUrl, type ChainName } from '../../src/chain/config.ts';
import { ChainTag } from './ChainTag.tsx';
import type { Timeline } from '../lib/replay.ts';
import { isMoneyKnown, segmentsFor, stageAt, toMs, toX } from '../lib/stage.ts';
import { recordedOn, shortHex } from '../lib/format.ts';
import { TimelineView } from './TimelineView.tsx';
import { CategoryTag, ReportView } from './ReportView.tsx';
import { KEY_STEP, Scrubber } from './Scrubber.tsx';
import { StagePanel } from './StagePanel.tsx';
import { MoneyPanel } from './MoneyPanel.tsx';
import { MoneyMeter } from './MoneyMeter.tsx';
import { useReplayClock } from './useReplayClock.ts';

type Props = {
  title: string;
  chain: ChainName;
  hash: string;
  model: string;
  recordedAt: string;
  costUsd: number;
  report: Report;
  timeline: Timeline;
  evidenceId: string | null;
};

const SPEEDS = [1, 4] as const;
const COPIED_MS = 1500;

function CopyHash({ hash }: { hash: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hash);
      setIsCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setIsCopied(false), COPIED_MS);
    } catch {
      setIsCopied(false);
    }
  };
  return <button type="button" className="ghost small" onClick={copy}>{isCopied ? 'Copied' : 'Copy'}</button>;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'A'].includes(target.tagName) || target.getAttribute('role') === 'slider');
}

export function Player({ title, chain, hash, model, recordedAt, costUsd, report, timeline, evidenceId }: Props) {
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const clock = useReplayClock(timeline.duration_ms, { autoplay: true, speed });
  const segments = useMemo(() => segmentsFor(timeline.steps, timeline.duration_ms), [timeline]);
  const stage = stageAt(timeline.steps, clock.elapsed);
  const known = isMoneyKnown(timeline.steps, clock.elapsed);
  const { toggle, seek, elapsed } = clock;

  // Space plays and pauses, arrows move through the run, unless a control has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); }
      const nudge = (dx: number) => seek(toMs(segments, Math.min(1, Math.max(0, toX(segments, elapsed) + dx))));
      if (e.key === 'ArrowRight') nudge(KEY_STEP);
      if (e.key === 'ArrowLeft') nudge(-KEY_STEP);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, seek, elapsed, segments]);

  return (
    <article className="replay">
      <header className="replay-head">
        <div className="rh-text">
          <a className="back" href="/#examples">← All examples</a>
          <p className="tags"><CategoryTag category={report.category} /><ChainTag chain={chain} /></p>
          <h1>{title}</h1>
          <p className="txid">
            <code title={hash}>{shortHex(hash, 10, 8)}</code>
            <CopyHash hash={hash} />
            <a href={explorerTxUrl(chain, hash)} rel="noopener noreferrer" target="_blank">{CHAINS[chain].explorerName} ↗</a>
          </p>
        </div>
        <MoneyMeter report={report} isKnown={known} />
      </header>

      <section className="deck" aria-label="Replay controls">
        <Scrubber segments={segments} elapsed={clock.elapsed} duration={timeline.duration_ms} onSeek={clock.seek} />
        <div className="deck-row">
          <button type="button" className="play" onClick={clock.toggle} aria-label={clock.done ? 'Replay from the start' : clock.playing ? 'Pause' : 'Play'}>
            {clock.done ? '↺' : clock.playing ? '❚❚' : '▶'}
          </button>
          <div className="seg" role="group" aria-label="Speed">
            {SPEEDS.map((s) => (
              <button type="button" key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>
            ))}
          </div>
          <button type="button" className="ghost" onClick={clock.finish} disabled={clock.done}>Skip to the answer</button>
          <span className="time">{(clock.elapsed / 1000).toFixed(1)}s / {(timeline.duration_ms / 1000).toFixed(1)}s</span>
          <span className="keys" aria-hidden="true"><kbd>space</kbd> play <kbd>←</kbd><kbd>→</kbd> move</span>
        </div>
      </section>

      <div id="answer">
        {clock.done ? (
          <ReportView report={report} evidenceId={evidenceId} steps={timeline.steps} />
        ) : (
          <div className="stage-grid">
            <StagePanel stage={stage} />
            <MoneyPanel report={report} isKnown={known} />
          </div>
        )}
      </div>

      <section className="how" aria-labelledby="how-h">
        <h2 id="how-h">Every step the agent took</h2>
        <TimelineView steps={timeline.steps} elapsed={clock.elapsed} timed={timeline.timed} />
        <p className="fine recorded">
          Recorded {recordedOn(recordedAt)} with {model.replace(/ \(.*\)$/, '')}. That run cost ${costUsd.toFixed(2)}; watching it is free.
        </p>
      </section>
    </article>
  );
}

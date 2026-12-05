'use client';

import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { toMs, toX, type Segment } from '../lib/stage.ts';
import { TOOL_FAMILY, TOOL_SHORT } from './Icons.tsx';

type Props = { segments: Segment[]; elapsed: number; duration: number; onSeek: (ms: number) => void; isSmall?: boolean };

export const KEY_STEP = 0.05;

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function labelFor(seg: Segment): string {
  if (seg.kind === 'answer') return 'Answer';
  return seg.names.map((n) => TOOL_SHORT[n] ?? n).join(' + ');
}

// The run as a track of sections: one per turn of tool calls, then the answer.
// Drag anywhere on it, or use the arrow keys, to move through the run.
export function Scrubber({ segments, elapsed, duration, onSeek, isSmall = false }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const at = toX(segments, elapsed);

  const seekTo = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    onSeek(toMs(segments, Math.min(1, Math.max(0, (clientX - box.left) / box.width))));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 1) seekTo(e.clientX);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const jumps: Record<string, number> = { ArrowRight: at + KEY_STEP, ArrowLeft: at - KEY_STEP, Home: 0, End: 1 };
    if (!(e.key in jumps)) return;
    e.preventDefault();
    onSeek(toMs(segments, Math.min(1, Math.max(0, jumps[e.key]!))));
  };

  return (
    <div
      ref={track}
      className={`track${isSmall ? ' small' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label="Replay position"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(elapsed)}
      aria-valuetext={`${seconds(elapsed)} of ${seconds(duration)}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      {segments.map((g) => {
        const state = at >= g.x1 ? 'past' : at >= g.x0 ? 'active' : 'ahead';
        const fill = state === 'active' ? (at - g.x0) / (g.x1 - g.x0) : state === 'past' ? 1 : 0;
        const family = g.kind === 'answer' ? 'report' : TOOL_FAMILY[g.names[0]!] ?? 'read';
        return (
          <span
            key={g.ids.join('+') || 'answer'}
            className={`seg-block fam-${family} is-${state}${g.kind === 'answer' ? ' is-answer' : ''}`}
            style={{ left: `${g.x0 * 100}%`, width: `${(g.x1 - g.x0) * 100}%`, '--fill': fill } as CSSProperties}
          >
            <span className="seg-fill" />
            {!isSmall && (
              <span className="seg-label">
                {g.kind === 'tool' && <span className="seg-n">{g.ns.join(', ')}</span>}
                <span className="seg-name">{labelFor(g)}</span>
              </span>
            )}
          </span>
        );
      })}
      <span className="head" style={{ left: `${at * 100}%` }} />
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Opts = { autoplay: boolean; speed: number; loopPauseMs?: number };

// One clock for full replays and the home page demo. Reduced motion jumps to the end.
export function useReplayClock(duration: number, { autoplay, speed, loopPauseMs }: Opts) {
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setElapsed(duration);
    else if (autoplay) setPlaying(true);
  }, [duration, autoplay]);

  useEffect(() => {
    if (!playing) {
      last.current = null;
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      const prev = last.current ?? now;
      last.current = now;
      setElapsed((e) => Math.min(e + (now - prev) * speed, duration));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, duration]);

  useEffect(() => {
    if (elapsed < duration || !playing) return;
    if (loopPauseMs === undefined) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setElapsed(0), loopPauseMs);
    return () => clearTimeout(t);
  }, [elapsed, duration, playing, loopPauseMs]);

  const done = elapsed >= duration;
  const toggle = useCallback(() => {
    if (done) {
      setElapsed(0);
      setPlaying(true);
    } else setPlaying((p) => !p);
  }, [done]);
  const finish = useCallback(() => {
    setElapsed(duration);
    setPlaying(false);
  }, [duration]);

  // Scrubbing pauses, so the run stays where it was put.
  const seek = useCallback((ms: number) => {
    setElapsed(Math.max(0, Math.min(ms, duration)));
    setPlaying(false);
  }, [duration]);

  return { elapsed, playing, done, toggle, finish, seek };
}

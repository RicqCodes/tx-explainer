'use client';

import { useLayoutEffect, useState } from 'react';
import { easeOutCubic, figureAt, netAt } from '../lib/countup.ts';

const COUNT_MS = 1200;

// Counts up to the figure when the answer appears. It renders the final text first, so the
// page reads right without JavaScript; reduced motion keeps it there.
export function CountUp({ usd, format }: { usd: number; format: 'figure' | 'net' }) {
  const [k, setK] = useState(1);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      setK(t >= 1 ? 1 : easeOutCubic(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setK(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [usd]);

  const text = format === 'figure' ? figureAt(usd, k) : netAt(usd, k);
  const final = format === 'figure' ? figureAt(usd, 1) : netAt(usd, 1);
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="visually-hidden">{final}</span>
    </>
  );
}

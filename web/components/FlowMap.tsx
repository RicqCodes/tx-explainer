'use client';

import { useMemo, useState, type PointerEvent } from 'react';
import type { Report } from '../../src/agent/report.ts';
import { moneyFlows, type FlowNode } from '../lib/flows.ts';
import { figureUsd } from '../lib/gainloss.ts';
import { splitRole } from '../lib/parties.ts';

const W = 720;
const ROW = 96;
const NODE_W = 228;
const NODE_H = 58;
const PAD = 24;
const MIN_STROKE = 2;
const MAX_STROKE = 26;
const NAME_MAX = 27;

type Point = { x: number; y: number };

function clip(text: string): string {
  return text.length > NAME_MAX ? `${text.slice(0, NAME_MAX - 1)}…` : text;
}

function initialLayout(nodes: readonly FlowNode[], height: number): Record<string, Point> {
  const place = (side: FlowNode['side'], x: number) => {
    const list = nodes.filter((n) => n.side === side);
    const gap = height / list.length;
    return list.map((n, i) => [n.id, { x, y: gap * i + gap / 2 }] as const);
  };
  return Object.fromEntries([...place('loss', PAD + NODE_W / 2), ...place('gain', W - PAD - NODE_W / 2)]);
}

function linkPath(a: Point, b: Point): string {
  const x1 = a.x + NODE_W / 2;
  const x2 = b.x - NODE_W / 2;
  const mid = (x1 + x2) / 2;
  return `M${x1},${a.y} C${mid},${a.y} ${mid},${b.y} ${x2},${b.y}`;
}

// Where the money went, as a map you can rearrange. Line widths follow the dollar amounts.
export function FlowMap({ report }: { report: Report }) {
  const flows = useMemo(() => moneyFlows(report), [report]);
  const sideMax = Math.max(1, ...(['loss', 'gain'] as const).map((s) => flows.nodes.filter((n) => n.side === s).length));
  const height = Math.max(ROW * 2, ROW * sideMax);
  const [pos, setPos] = useState(() => initialLayout(flows.nodes, height));
  const [hover, setHover] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  if (flows.nodes.length === 0) return null;
  const maxLink = Math.max(...flows.links.map((l) => l.usd));
  const width = (usd: number) => MIN_STROKE + (MAX_STROKE - MIN_STROKE) * Math.sqrt(usd / maxLink);

  const toSvg = (e: PointerEvent<SVGElement>): Point | null => {
    const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
    const m = svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: Math.min(W - NODE_W / 2, Math.max(NODE_W / 2, p.x)), y: Math.min(height - NODE_H / 2, Math.max(NODE_H / 2, p.y)) };
  };
  const onMove = (id: string) => (e: PointerEvent<SVGGElement>) => {
    if (dragging !== id) return;
    const p = toSvg(e);
    if (p) setPos((old) => ({ ...old, [id]: p }));
  };
  const label = flows.links.map((l) => {
    const from = flows.nodes.find((n) => n.id === l.from)!;
    const to = flows.nodes.find((n) => n.id === l.to)!;
    return `${splitRole(from.name).short} to ${splitRole(to.name).short}: ${figureUsd(l.usd)}`;
  }).join('; ');

  return (
    <>
    <h3>Where the money went</h3>
    <figure className="flowmap">
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`Where the money went. ${label}`} className={hover ? 'has-hover' : ''}>
        <defs>
          <linearGradient id="flow-grad" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--loss)" />
            <stop offset="1" stopColor="var(--gain)" />
          </linearGradient>
        </defs>
        {flows.links.map((l) => {
          const d = linkPath(pos[l.from]!, pos[l.to]!);
          const lit = hover === null || hover === l.from || hover === l.to;
          return (
            <g key={`${l.from}-${l.to}`} className={`link${lit ? ' is-lit' : ''}`}>
              <path d={d} className="link-base" strokeWidth={width(l.usd)} />
              <path d={d} className="link-flow" strokeWidth={Math.max(1.5, width(l.usd) / 3)} />
            </g>
          );
        })}
        {flows.nodes.map((n) => {
          const p = pos[n.id]!;
          return (
            <g
              key={n.id}
              className={`fnode ${n.side}${dragging === n.id ? ' is-dragging' : ''}`}
              transform={`translate(${p.x - NODE_W / 2},${p.y - NODE_H / 2})`}
              onPointerEnter={() => setHover(n.id)}
              onPointerLeave={() => setHover(null)}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(n.id); }}
              onPointerMove={onMove(n.id)}
              onPointerUp={() => setDragging(null)}
            >
              <rect width={NODE_W} height={NODE_H} rx="16" />
              <text x="16" y="24" className="fn-name">{clip(splitRole(n.name).short)}</text>
              <text x="16" y="44" className="fn-net">{n.side === 'loss' ? '−' : '+'}{figureUsd(n.usd)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="fine">Drag the boxes to rearrange. Lines show net results shared out by what each party gained, not single transfers.</figcaption>
    </figure>
    </>
  );
}

import type { CSSProperties } from 'react';
import type { Report } from '../../src/agent/report.ts';
import { figureUsd, keyStatement, moneySplit } from '../lib/gainloss.ts';
import { CategoryTag } from './ReportView.tsx';
import { splitRole } from '../lib/parties.ts';
import { CountUp } from './CountUp.tsx';

const SPLIT_COLORS = ['#1d2330', '#c98a00', '#0f9d8a', '#7b61ff', '#d04f8a'];
const MIN_SPLIT_SHARE_SHOWN = 0.001;

export function AnswerTop({ report, isSmall = false }: { report: Report; isSmall?: boolean }) {
  const key = keyStatement(report);
  return (
    <div className={`answer-top${isSmall ? ' small' : ''}`}>
      <div className="answer-text">
        <CategoryTag category={report.category} />
        <h2 className="headline">{report.headline}</h2>
      </div>
      <div className={`key tone-${key.tone}`}>
        <span className="key-label">{key.label}</span>
        <span className="key-value">{key.usd === null ? key.value : <CountUp usd={key.usd} format="figure" />}</span>
      </div>
    </div>
  );
}

// One bar: where the gains went, split by who received them.
export function MoneySplit({ report }: { report: Report }) {
  const parts = report.category === 'swap' || report.category === 'failed' ? [] : moneySplit(report);
  if (parts.length === 0) return null;
  return (
    <div className="split">
      <p className="split-h">Where the money went</p>
      <div className="split-bar" role="img" aria-label={parts.map((p) => `${p.name} ${Math.round(p.share * 100)}%`).join(', ')}>
        {parts.map((p, i) => (
          <span key={p.address} style={{ flexGrow: Math.max(p.share, MIN_SPLIT_SHARE_SHOWN), background: SPLIT_COLORS[i % SPLIT_COLORS.length] } as CSSProperties} />
        ))}
      </div>
      <ul className="split-legend">
        {parts.map((p, i) => (
          <li key={p.address} style={{ '--swatch': SPLIT_COLORS[i % SPLIT_COLORS.length] } as CSSProperties}>
            {figureUsd(p.usd)} to {splitRole(p.name).short}
          </li>
        ))}
      </ul>
    </div>
  );
}

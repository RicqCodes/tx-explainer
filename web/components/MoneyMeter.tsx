import type { Report } from '../../src/agent/report.ts';
import { keyStatement } from '../lib/gainloss.ts';
import { CountUp } from './CountUp.tsx';

// The headline figure. It stays blank until the agent has read the balance changes.
export function MoneyMeter({ report, isKnown }: { report: Report; isKnown: boolean }) {
  const key = keyStatement(report);
  return (
    <div className={`meter tone-${key.tone}${isKnown ? ' is-known' : ''}`} aria-live="polite">
      <span className="meter-label">{isKnown ? key.label : 'Reading the balances…'}</span>
      <span className="meter-value">
        {!isKnown ? '—' : key.usd === null ? key.value : <CountUp usd={key.usd} format="figure" />}
      </span>
    </div>
  );
}

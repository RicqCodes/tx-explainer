import type { CSSProperties } from 'react';
import type { Report } from '../../src/agent/report.ts';
import { figureUsd, partyRows } from '../lib/gainloss.ts';
import { partyKind, splitRole } from '../lib/parties.ts';
import { compactAmount, displayUsd, shortHex } from '../lib/format.ts';
import { PartyIcon } from './PartyIcon.tsx';

const SMALL_USD = 100;

function netText(v: number): string {
  const abs = Math.abs(v);
  return abs >= SMALL_USD ? figureUsd(abs) : displayUsd(abs);
}

// Rounded for reading; exact digits are in the table further down.
function changeText(c: { asset: string; amount: string }): string {
  return `${c.amount.trim().startsWith('-') ? '−' : '+'}${compactAmount(c.amount)} ${c.asset}`;
}

export function PartyCards({ report }: { report: Report }) {
  const { rows, unpriced, gas } = partyRows(report);
  return (
    <div className="parties">
      {rows.length === 0 && unpriced.length === 0 && <p className="parties-none">No money changed hands.</p>}
      {rows.length > 0 && (
        <ul className="party-grid">
          {rows.map((r) => {
            const lost = r.netUsd < 0;
            const kind = partyKind(r.name, r.label);
            const { short, rest } = splitRole(r.name);
            const sub = rest ?? (r.label && r.label !== r.name ? r.label : shortHex(r.address));
            return (
              <li key={r.address} className={`party ${lost ? 'loss' : 'gain'} kind-${kind}`}>
                <div className="party-top">
                  <span className="party-icon"><PartyIcon kind={kind} /></span>
                  <span className="party-name">{short}</span>
                </div>
                <span className="party-sub">{sub}</span>
                <span className="party-net" aria-label={`${lost ? 'lost' : 'gained'} ${netText(r.netUsd)}`}>
                  {lost ? '−' : '+'}{netText(r.netUsd)}
                </span>
                <span className="party-bar" aria-hidden="true">
                  <i style={{ '--share': r.share } as CSSProperties} />
                </span>
                <span className="party-moves">{r.changes.map(changeText).join(', ')}</span>
              </li>
            );
          })}
        </ul>
      )}
      {gas && (
        <p className="fine gas">
          Gas fee: {compactAmount(gas.amount)} {gas.asset}
          {gas.usd !== null && ` (${displayUsd(gas.usd)})`}, paid by the sender.
        </p>
      )}
      {unpriced.length > 0 && (
        <details className="unpriced">
          <summary>{unpriced.length} more balance change{unpriced.length === 1 ? '' : 's'} with no price (internal tokens)</summary>
          <ul>
            {unpriced.map((p) => (
              <li key={p.address}>{p.name} <code>{shortHex(p.address)}</code>: {p.changes.map(changeText).join(', ')}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

import type { CSSProperties } from 'react';
import type { Report } from '../../src/agent/report.ts';
import { figureUsd, partyRows } from '../lib/gainloss.ts';
import { splitRole } from '../lib/parties.ts';

const SHOWN = 4;

// Who is up and who is down, filled in once the balance changes come back.
export function MoneyPanel({ report, isKnown }: { report: Report; isKnown: boolean }) {
  const rows = partyRows(report).rows.slice(0, SHOWN);
  return (
    <section className="money" aria-label="Who gained and who lost so far">
      <p className="money-h">Who gained and who lost</p>
      {!isKnown ? (
        <p className="money-wait">The agent has not read the balance changes yet.</p>
      ) : rows.length === 0 ? (
        <p className="money-wait">No priced money moved.</p>
      ) : (
        <ul className="money-rows">
          {rows.map((r, i) => (
            <li key={r.address} className={r.netUsd < 0 ? 'loss' : 'gain'} style={{ '--i': i, '--share': r.share } as CSSProperties}>
              <span className="mr-name">{splitRole(r.name).short}</span>
              <span className="mr-bar" aria-hidden="true"><i /></span>
              <span className="mr-net">{r.netUsd < 0 ? '−' : '+'}{figureUsd(r.netUsd)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

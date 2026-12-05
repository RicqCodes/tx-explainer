import type { Report } from '../../src/agent/report.ts';
import type { Step } from '../lib/replay.ts';
import { displayAmount, displayUsd, shortHex } from '../lib/format.ts';
import { PartyCards } from './PartyCards.tsx';
import { FlowMap } from './FlowMap.tsx';

type Props = { report: Report; evidenceId: string | null; steps: Step[] };

export const CATEGORY_TEXT: Record<Report['category'], string> = {
  swap: 'Swap',
  liquidation: 'Liquidation',
  exploit: 'Exploit',
  failed: 'Failed transaction',
  transfer: 'Transfer',
  other: 'Other',
};

export function CategoryTag({ category }: { category: Report['category'] }) {
  return <span className={`tag cat-${category}`}>{CATEGORY_TEXT[category]}</span>;
}

function ExactAmounts({ report, evidenceId, steps }: Props) {
  const evidence = steps.find((s) => s.id === evidenceId);
  const n = evidence?.kind === 'tool' ? evidence.n : null;
  return (
    <details className="exact">
      <summary>Exact amounts</summary>
      <div className="table-wrap">
        <table className="dense">
          <thead>
            <tr><th>Who</th><th className="num">Change</th><th className="num">USD</th></tr>
          </thead>
          <tbody>
            {report.movements.map((m, i) => (
              <tr key={`${m.address}-${m.asset}-${i}`}>
                <td>{m.role ?? m.label ?? 'Unlabelled'} <code title={m.address}>{shortHex(m.address)}</code></td>
                <td className={`num ${m.amount.startsWith('-') ? 'out' : 'in'}`}><code title={m.amount}>{displayAmount(m.amount, 6)}</code> {m.asset}</td>
                <td className="num">{displayUsd(m.usd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {n !== null && <p className="fine">Every amount was checked against <a href={`#step-${evidenceId}`}>step {n}</a> before the report was accepted.</p>}
    </details>
  );
}

export function ReportView({ report, evidenceId, steps }: Props) {
  return (
    <aside className="verdict" aria-label="Answer">
      <p className="verdict-kicker">The answer</p>
      <h2 className="headline">{report.headline}</h2>

      <FlowMap report={report} />

      <h3>Who gained and who lost</h3>
      <PartyCards report={report} />

      <div className="verdict-cols">
        <div>
          <h3>The agent’s explanation</h3>
          <p className="explanation">{report.summary}</p>
          <h3>How sure it is</h3>
          <p className="confidence">{report.confidence}</p>
        </div>
        <div>
          <h3>Warning signs</h3>
          {report.suspicious.length > 0
            ? <ul className="warnings">{report.suspicious.map((s, i) => <li key={i}>{s}</li>)}</ul>
            : <p className="fine">None found.</p>}
          {report.movements.length > 0 && <ExactAmounts report={report} evidenceId={evidenceId} steps={steps} />}
        </div>
      </div>
    </aside>
  );
}

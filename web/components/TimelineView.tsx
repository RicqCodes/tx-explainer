import { stepStatus, type Step, type ToolStep } from '../lib/replay.ts';
import { shortHex } from '../lib/format.ts';
import { TOOL_FAMILY } from './Icons.tsx';
import { ToolOutput } from './ToolOutput.tsx';
import { describeOutput } from '../lib/outputs.ts';

export const TOOL_TITLES: Record<string, string> = {
  get_transaction: 'Read the transaction',
  get_decoded_logs: 'Decode the event logs',
  get_balance_changes: 'Net the balance changes',
  get_call_trace: 'Walk the call trace',
  get_contract_info: 'Look up a contract',
  lookup_selector: 'Guess a function name',
  submit_report: 'Submit the report',
};

function argChips(args: Record<string, unknown>) {
  return Object.entries(args).map(([k, v]) => {
    const value = typeof v === 'string' && /^0x[0-9a-f]{40}$/i.test(v) ? shortHex(v) : String(v);
    return (
      <span key={k} className="chip">
        {k.replace(/_/g, ' ')} <code>{value}</code>
      </span>
    );
  });
}

function Op({ step, running, timed, isCompact }: { step: ToolStep; running: boolean; timed: boolean; isCompact: boolean }) {
  const family = TOOL_FAMILY[step.name] ?? 'read';
  const took = timed && step.done_ms !== null ? `${((step.done_ms - step.at_ms) / 1000).toFixed(1)}s` : null;
  const chips = argChips(step.args);
  return (
    <li id={`step-${step.id}`} className={`op fam-${family}${running ? ' running' : ''}${step.isError ? ' failed' : ''}`}>
      <div className="op-head">
        <span className="op-n">{step.n}</span>
        <span className="op-title">{TOOL_TITLES[step.name] ?? step.name}</span>
        {!isCompact && <code className="op-fn">{step.name}</code>}
        {took && !running && <span className="op-time">{took}</span>}
      </div>
      {!isCompact && chips.length > 0 && <div className="op-args">{chips}</div>}
      <p className="op-result">{running ? <span className="working">Working</span> : step.output ? describeOutput(step.name, step.output, step.summary ?? '') : step.summary ?? 'No result recorded.'}</p>
      {!isCompact && !running && step.output && (
        <details className="op-out">
          <summary>Show result</summary>
          <ToolOutput tool={step.name} output={step.output} />
        </details>
      )}
    </li>
  );
}

type Props = { steps: Step[]; elapsed: number; timed: boolean; isCompact?: boolean; limit?: number };

export function TimelineView({ steps, elapsed, timed, isCompact = false, limit }: Props) {
  const shown = steps.filter((s) => s.kind !== 'report' && stepStatus(s, elapsed) !== 'hidden');
  const visible = limit ? shown.slice(-limit) : shown;
  return (
    <ol className={`steps${isCompact ? ' compact' : ''}`} aria-label="What the agent did">
      {visible.length === 0 && <li className="note">Starting…</li>}
      {visible.map((s) =>
        s.kind === 'tool' ? (
          <Op key={s.id} step={s} running={stepStatus(s, elapsed) === 'running'} timed={timed} isCompact={isCompact} />
        ) : s.kind === 'note' ? (
          <li key={s.id} className="note">
            {s.text}
          </li>
        ) : null,
      )}
    </ol>
  );
}

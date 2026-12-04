import { stepStatus, type Step, type ToolStep } from '../lib/replay.ts';
import { TOOL_FAMILY } from './Icons.tsx';

const SHORT: Record<string, string> = {
  get_transaction: 'Transaction',
  get_decoded_logs: 'Events',
  get_balance_changes: 'Balances',
  get_call_trace: 'Call trace',
  get_contract_info: 'Contract',
  lookup_selector: 'Name lookup',
  submit_report: 'Report check',
};

// The run as a row of nodes: one per tool call, coloured by tool type, then the answer.
export function Stepper({ steps, elapsed, isDone }: { steps: Step[]; elapsed: number; isDone: boolean }) {
  const tools = steps.filter((s): s is ToolStep => s.kind === 'tool');
  return (
    <ol className="stepper" aria-label="Steps in this run">
      {tools.map((s) => {
        const state = stepStatus(s, elapsed);
        return (
          <li key={s.id} className={`node fam-${TOOL_FAMILY[s.name] ?? 'read'} is-${state}`}>
            <a href={`#step-${s.id}`} aria-label={`Step ${s.n}: ${SHORT[s.name] ?? s.name}, ${state === 'hidden' ? 'not started' : state}`}>
              <span className="node-dot">{s.n}</span>
              <span className="node-label">{SHORT[s.name] ?? s.name}</span>
            </a>
          </li>
        );
      })}
      <li className={`node fam-report is-${isDone ? 'done' : 'hidden'}`}>
        <a href="#answer" aria-label={`Answer, ${isDone ? 'ready' : 'not ready yet'}`}>
          <span className="node-dot">✓</span>
          <span className="node-label">Answer</span>
        </a>
      </li>
    </ol>
  );
}

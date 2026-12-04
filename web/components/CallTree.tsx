import type { TraceOut } from '../lib/outputs.ts';
import { shortHex } from '../lib/format.ts';

const TYPE_TEXT: Record<string, string> = { CALL: 'call', DELEGATECALL: 'delegate', STATICCALL: 'static', CREATE: 'create', CREATE2: 'create2', SELFDESTRUCT: 'destruct' };

export function CallTree({ data }: { data: TraceOut }) {
  const minDepth = Math.min(...data.entries.map((e) => e.depth));
  return (
    <div className="calltree">
      <ol>
        {data.entries.map((e) => (
          <li key={e.path} className={e.reverted ? 'reverted' : undefined} style={{ ['--depth' as string]: e.depth - minDepth }}>
            <span className={`ct-type t-${e.type.toLowerCase()}`}>{TYPE_TEXT[e.type] ?? e.type.toLowerCase()}</span>
            <span className="ct-target">{e.to_label ?? (e.to ? shortHex(e.to) : 'new contract')}</span>
            <span className="ct-fn">
              .{e.function}
              {e.function_source === '4byte_guess' && <span className="ct-guess" title="Name guessed from the selector database"> guess</span>}
            </span>
            {e.value_eth && <span className="ct-value">{e.value_eth} ETH</span>}
            {e.repeat && <span className="ct-repeat">×{e.repeat}</span>}
            {e.reverted && <span className="ct-revert">reverted{e.error ? `: ${e.error}` : ''}</span>}
          </li>
        ))}
      </ol>
      <p className="ct-foot">
        {data.matching} of {data.total_frames} calls shown
        {data.hidden_static > 0 && `, ${data.hidden_static} read-only calls hidden`}
        {data.hidden_deeper > 0 && `, ${data.hidden_deeper} deeper calls hidden`}.
      </p>
    </div>
  );
}

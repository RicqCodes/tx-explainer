import type { ReactNode } from 'react';
import { argText, parseToolOutput, type BalancesOut, type ContractOut, type LogsOut, type TxOut } from '../lib/outputs.ts';
import { displayAmount, displayUsd, shortHex } from '../lib/format.ts';
import { CallTree } from './CallTree.tsx';

const MAX_RAW_CHARS = 20_000;
const MAX_FUNCTIONS = 18;

function Who({ address, label }: { address: string; label?: string | null }) {
  return (
    <span className="who-inline">
      {label && <span>{label} </span>}
      <code title={address}>{shortHex(address)}</code>
    </span>
  );
}

function Grid({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const SOURCE_TEXT: Record<string, string> = { verified_abi: 'verified ABI', standard_abi: 'standard ABI', '4byte_guess': 'guessed name', unknown: 'unknown', none: '' };

function TxView({ d }: { d: TxOut }) {
  const rows: [string, ReactNode][] = [
    ['Status', <span className={d.status === 'success' ? 'ok' : 'bad'}>{d.status}</span>],
    ['Block', <>{d.block.toLocaleString('en-US')} <span className="dim">{d.timestamp.replace('T', ' ').slice(0, 16)} UTC</span></>],
    ['From', <Who address={d.from.address} label={d.from.label} />],
    ['To', d.to ? <><Who address={d.to.address} label={d.to.label ?? d.to.contract_name} /> <span className="dim">{d.to.verified ? 'verified' : 'unverified'}</span></> : 'none'],
    ['Called', d.method ? <><code>{d.method.name}</code> <span className="dim">{SOURCE_TEXT[d.method.source] ?? d.method.source}</span></> : 'nothing'],
  ];
  if (d.method?.router_steps?.length) rows.push(['Router plan', <span className="chips">{d.method.router_steps.map((s) => <code key={s}>{s}</code>)}</span>]);
  if (d.revert) rows.push(['Reverted with', <code className="bad">{d.revert.name ?? d.revert.error}</code>]);
  rows.push(['Value', `${d.value_eth} ETH`], ['Gas fee', `${d.gas_fee_eth} ETH`], ['Events', String(d.log_count)]);
  return <Grid rows={rows} />;
}

function LogsView({ d }: { d: LogsOut }) {
  return (
    <div className="table-wrap">
      <table className="dense">
        <thead><tr><th>#</th><th>Event</th><th>Emitted by</th><th>Details</th></tr></thead>
        <tbody>
          {d.logs.map((l) => (
            <tr key={l.index}>
              <td className="dim">{l.index}</td>
              <td><code>{l.event}</code>{l.source === '4byte_guess' && <span className="dim"> guess</span>}</td>
              <td>{l.label ?? <code>{shortHex(l.address)}</code>}</td>
              <td className="details">{l.args ? Object.entries(l.args).filter(([k]) => k !== 'note').map(([k, v]) => `${k} ${argText(v)}`).join(', ') : 'not decoded'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.next_cursor && <p className="dim">Showing {d.logs.length} of {d.total}; the agent can page through the rest.</p>}
    </div>
  );
}

function BalancesView({ d }: { d: BalancesOut }) {
  return (
    <div className="table-wrap">
      <table className="dense">
        <thead><tr><th>Address</th><th className="num">Change</th><th className="num">USD</th></tr></thead>
        <tbody>
          {d.rows.map((r, i) => (
            <tr key={i}>
              <td><Who address={r.address} label={r.label} /></td>
              <td className={`num ${r.amount.startsWith('-') ? 'out' : 'in'}`}><code>{displayAmount(r.amount, 4)}</code> {r.asset}</td>
              <td className="num">{displayUsd(r.usd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dim">Gas: {d.gas_fee.eth} ETH ({displayUsd(d.gas_fee.usd)}) paid by {shortHex(d.gas_fee.payer)}.</p>
      {d.flags.length > 0 && <ul className="flags">{d.flags.map((f) => <li key={f}>{f}</li>)}</ul>}
    </div>
  );
}

function ContractView({ d }: { d: ContractOut }) {
  if (!d.is_contract) return <p>Not a contract: no code at this address.</p>;
  const fns = d.state_changing_functions ?? [];
  const rows: [string, ReactNode][] = [
    ['Contract', <Who address={d.address} label={d.label ?? d.name} />],
    ['Source', d.verified ? 'verified' : 'unverified'],
  ];
  if (d.proxy) rows.push(['Proxy to', <><code>{shortHex(d.proxy.implementation)}</code> {d.proxy.implementation_name && <span className="dim">{d.proxy.implementation_name}</span>}</>]);
  if (fns.length) {
    rows.push(['Can change state', <span className="chips">{fns.slice(0, MAX_FUNCTIONS).map((f) => <code key={f}>{f.split('(')[0]}</code>)}{fns.length > MAX_FUNCTIONS && <span className="dim">and {fns.length - MAX_FUNCTIONS} more</span>}</span>]);
  }
  return <Grid rows={rows} />;
}

export function ToolOutput({ tool, output }: { tool: string; output: string }) {
  const parsed = parseToolOutput(tool, output);
  switch (parsed.kind) {
    case 'tx': return <TxView d={parsed.data} />;
    case 'logs': return <LogsView d={parsed.data} />;
    case 'balances': return <BalancesView d={parsed.data} />;
    case 'trace': return <CallTree data={parsed.data} />;
    case 'contract': return <ContractView d={parsed.data} />;
    case 'selector':
      return parsed.data.candidates.length
        ? <ul className="candidates">{parsed.data.candidates.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        : <p>No known signature.</p>;
    case 'raw': {
      let text = parsed.text;
      try {
        text = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // Cut or plain-text output; show as is.
      }
      return <pre className="raw">{text.length > MAX_RAW_CHARS ? `${text.slice(0, MAX_RAW_CHARS)}\n… cut for display` : text}</pre>;
    }
  }
}

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { FEATURED, titleFor } from '../web/lib/examples.ts';
import { keyFigure, keyStatement, partyRows, figureUsd } from '../web/lib/gainloss.ts';
import { buildTimeline, type Run } from '../web/lib/replay.ts';
import { loadReplay, replayNames } from '../web/lib/replays-fs.ts';
import { splitRole } from '../web/lib/parties.ts';
import { MiniReplay } from '../web/components/MiniReplay.tsx';
import { HashAsk } from '../web/components/HashAsk.tsx';
import { CategoryTag } from '../web/components/ReportView.tsx';
import { TOOL_FAMILY, ToolIcon } from '../web/components/Icons.tsx';
import { ChainTag } from '../web/components/ChainTag.tsx';
import { chainOrDefault, type ChainName } from '../src/chain/config.ts';

const DEMO = 'exploit';
const PREVIEW_PARTIES = 2;
const MIN_PREVIEW_USD = 1;
const TRY = [
  { name: 'exploit', label: 'Euler exploit' },
  { name: 'liquidation', label: 'Aave liquidation' },
  { name: 'bybit', label: 'Bybit hack' },
  { name: 'revert', label: 'A failed swap' },
];
const TOOLS = ['get_transaction', 'get_balance_changes', 'get_decoded_logs', 'get_call_trace', 'get_contract_info', 'lookup_selector'];

type Loaded = readonly [string, Run];
type Report = NonNullable<Run['report']>;

function previewParties(report: Report) {
  return partyRows(report).rows.filter((r) => Math.abs(r.netUsd) >= MIN_PREVIEW_USD).slice(0, PREVIEW_PARTIES);
}

function ExampleCard({ name, title, blurb, report, chain }: { name: string; title: string; blurb: string; report: Report; chain: ChainName }) {
  const key = keyStatement(report);
  return (
    <Link href={`/replay/${name}`} className={`card cat-${report.category}`}>
      <span className="tags"><CategoryTag category={report.category} /><ChainTag chain={chain} /></span>
      <span className="card-title">{title}</span>
      <span className={`card-figure tone-${key.tone}`}>{key.value}<small>{key.label}</small></span>
      <span className="card-blurb">{blurb}</span>
      {previewParties(report).length > 0 && (
        <span className="card-parties">
          {previewParties(report).map((r) => (
            <span key={r.address} className={r.netUsd < 0 ? 'loss' : 'gain'} style={{ '--share': r.share } as CSSProperties}>
              <span className="cp-name">{splitRole(r.name).short}</span>
              <span className="cp-net">{r.netUsd < 0 ? '−' : '+'}{figureUsd(r.netUsd)}</span>
            </span>
          ))}
        </span>
      )}
      <span className="card-go" aria-hidden="true">Watch the replay</span>
    </Link>
  );
}

export default async function Home() {
  const names = await replayNames();
  const loaded = await Promise.all(names.map(async (n) => [n, await loadReplay(n)] as const));
  const runs = new Map(loaded.filter((x): x is Loaded => Boolean(x[1]?.report)));
  const demo = runs.get(DEMO);
  const featured = FEATURED.filter((e) => runs.has(e.name));
  const others = names.filter((n) => runs.has(n) && !FEATURED.some((e) => e.name === n));
  const index = [...runs.entries()].map(([name, run]) => ({ name, hash: run.hash }));

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <h1>Paste a transaction. Watch an agent work out what happened.</h1>
          <p className="lede">
            An AI agent reads Ethereum, BNB Chain, Base, Arbitrum, Optimism and Polygon with read-only tools, shows every step it takes, and tells you who gained, who lost
            and how much. Every number in its answer is checked against the chain.
          </p>
          <HashAsk index={index} examples={TRY.filter((t) => runs.has(t.name))} />
        </div>
        {demo?.report && <MiniReplay name={DEMO} title={titleFor(DEMO)} report={demo.report} timeline={buildTimeline(demo)} />}
      </section>

      <section id="how" className="how-band" aria-labelledby="how-h">
        <h2 id="how-h">How it works</h2>
        <ol>
          <li>
            <span className="hiw-n">1</span>
            <strong>You paste a transaction</strong>
            <span>A transaction hash from any of six chains, or a block explorer link.</span>
          </li>
          <li>
            <span className="hiw-n">2</span>
            <strong>The agent picks its tools</strong>
            <span>It decides what to read next and says why, one call at a time.</span>
            <span className="tool-chips">
              {TOOLS.map((t) => (
                <span key={t} className={`tool-chip fam-${TOOL_FAMILY[t]}`}><ToolIcon name={t} />{t}</span>
              ))}
            </span>
          </li>
          <li>
            <span className="hiw-n">3</span>
            <strong>You get a checked answer</strong>
            <span>Plain English, with every amount matched against the balance changes before it is shown.</span>
          </li>
        </ol>
      </section>

      <section id="examples" aria-labelledby="examples-h">
        <div className="section-head">
          <h2 id="examples-h">Examples</h2>
          <p className="fine">Real transactions, recorded agent runs. Watching them is free.</p>
        </div>
        <ul className="cards">
          {featured.map((e) => (
            <li key={e.name}><ExampleCard name={e.name} title={e.title} blurb={e.blurb} report={runs.get(e.name)!.report!} chain={chainOrDefault(runs.get(e.name)!.chain)} /></li>
          ))}
        </ul>
        {others.length > 0 && (
          <ul className="runs" aria-label="More examples">
            {others.map((n) => {
              const report = runs.get(n)!.report!;
              const key = keyStatement(report);
              return (
                <li key={n}>
                  <Link href={`/replay/${n}`}>
                    <span className="tags"><CategoryTag category={report.category} /><ChainTag chain={chainOrDefault(runs.get(n)!.chain)} /></span>
                    <span className="run-title">{titleFor(n)}</span>
                    <span className={`run-figure tone-${key.tone}`}>{keyFigure(report)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

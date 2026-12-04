import Link from 'next/link';
import { FEATURED, titleFor } from '../web/lib/examples.ts';
import { keyFigure, partyRows, figureUsd } from '../web/lib/gainloss.ts';
import { buildTimeline, type Run } from '../web/lib/replay.ts';
import { loadReplay, replayNames } from '../web/lib/replays-fs.ts';
import { MiniReplay } from '../web/components/MiniReplay.tsx';
import { CategoryTag } from '../web/components/ReportView.tsx';

const DEMO = 'exploit';

type Loaded = readonly [string, Run];

const PREVIEW_PARTIES = 2;
const MIN_PREVIEW_USD = 1;

function previewParties(report: NonNullable<Run['report']>) {
  return partyRows(report).rows.filter((r) => Math.abs(r.netUsd) >= MIN_PREVIEW_USD).slice(0, PREVIEW_PARTIES);
}

export default async function Home() {
  const names = await replayNames();
  const loaded = await Promise.all(names.map(async (n) => [n, await loadReplay(n)] as const));
  const runs = new Map(loaded.filter((x): x is Loaded => Boolean(x[1]?.report)));
  const demo = runs.get(DEMO);
  const featured = FEATURED.filter((e) => runs.has(e.name));
  const others = names.filter((n) => runs.has(n) && !FEATURED.some((e) => e.name === n));

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <h1>Explain any Ethereum transaction in plain English.</h1>
          <p className="lede">
            Paste a transaction hash. An AI agent reads the blockchain with read-only tools, shows each step it takes, and tells you who
            gained and who lost. Every number in its answer is checked against the chain.
          </p>
          <form className="ask" aria-describedby="ask-note">
            <label htmlFor="hash" className="visually-hidden">Transaction hash</label>
            <input id="hash" name="hash" placeholder="Transaction hash, starting 0x…" disabled spellCheck={false} autoComplete="off" />
            <button type="submit" disabled>Explain</button>
          </form>
          <p id="ask-note" className="fine">Live runs are switched off for now. Try one of the recorded examples below.</p>
        </div>
        {demo?.report && <MiniReplay name={DEMO} title={titleFor(DEMO)} report={demo.report} timeline={buildTimeline(demo)} />}
      </section>

      <section className="how-it-works" aria-label="How it works">
        <ol>
          <li><span className="hiw-n">1</span><strong>Paste a transaction</strong><span>Any Ethereum transaction hash.</span></li>
          <li><span className="hiw-n">2</span><strong>The agent investigates</strong><span>It reads the receipt, the event logs, the call trace and the contracts involved, step by step.</span></li>
          <li><span className="hiw-n">3</span><strong>You get the answer</strong><span>Who gained, who lost and how much, in plain English, with every number checked.</span></li>
        </ol>
      </section>

      <section aria-labelledby="examples-h">
        <h2 id="examples-h">Examples</h2>
        <ul className="cards">
          {featured.map((e) => {
            const report = runs.get(e.name)!.report!;
            return (
              <li key={e.name}>
                <Link href={`/replay/${e.name}`} className="card">
                  <CategoryTag category={report.category} />
                  <span className="card-title">{e.title}</span>
                  <span className="card-figure">{keyFigure(report)}</span>
                  <span className="card-blurb">{e.blurb}</span>
                  {previewParties(report).length > 0 && (
                  <span className="card-parties">
                    {previewParties(report).map((r) => (
                      <span key={r.address} className={r.netUsd < 0 ? 'loss' : 'gain'}>
                        <span className="cp-name">{r.name}</span>
                        <span className="cp-net">{r.netUsd < 0 ? '−' : '+'}{figureUsd(r.netUsd)}</span>
                      </span>
                    ))}
                  </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {others.length > 0 && (
        <section aria-labelledby="more-h">
          <h2 id="more-h">More examples</h2>
          <ul className="runs">
            {others.map((n) => {
              const report = runs.get(n)!.report!;
              return (
                <li key={n}>
                  <Link href={`/replay/${n}`}>
                    <span className="run-title">{titleFor(n)}</span>
                    <span className="run-figure">{keyFigure(report)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

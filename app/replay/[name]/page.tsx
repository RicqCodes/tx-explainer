import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Player } from '../../../web/components/Player.tsx';
import { chainOrDefault } from '../../../src/chain/config.ts';
import { titleFor } from '../../../web/lib/examples.ts';
import { buildTimeline, evidenceStepId } from '../../../web/lib/replay.ts';
import { loadReplay, replayNames } from '../../../web/lib/replays-fs.ts';

type Params = { params: Promise<{ name: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await replayNames()).map((name) => ({ name }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { name } = await params;
  return { title: `${titleFor(name)} | Tx Explainer` };
}

export default async function ReplayPage({ params }: Params) {
  const { name } = await params;
  const run = await loadReplay(name);
  if (!run || !run.report) notFound();
  const timeline = buildTimeline(run);
  return (
    <Player
      title={titleFor(name)}
      chain={chainOrDefault(run.chain)}
      hash={run.hash}
      model={run.model}
      recordedAt={run.recorded_at}
      costUsd={run.cost_usd}
      report={run.report}
      timeline={timeline}
      evidenceId={evidenceStepId(timeline.steps)}
    />
  );
}

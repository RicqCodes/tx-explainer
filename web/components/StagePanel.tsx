import type { Stage } from '../lib/stage.ts';
import { describeOutput } from '../lib/outputs.ts';
import { TOOL_FAMILY, ToolIcon } from './Icons.tsx';
import { TOOL_TITLES } from './TimelineView.tsx';

const STATUS_TEXT: Record<Stage['status'], string> = {
  waiting: 'Getting ready',
  running: 'Working',
  done: 'Got a result',
  answer: 'Answer ready',
};

function resultLine(stage: Stage): string {
  const s = stage.step;
  if (!s) return 'The agent is about to make its first call.';
  if (stage.status === 'running') return 'Waiting for the result…';
  if (s.output) return describeOutput(s.name, s.output, s.summary ?? '');
  return s.summary ?? 'No result recorded.';
}

// What the agent is doing at this moment of the replay.
export function StagePanel({ stage, isSmall = false }: { stage: Stage; isSmall?: boolean }) {
  const s = stage.step;
  const family = s ? TOOL_FAMILY[s.name] ?? 'read' : 'read';
  return (
    <section className={`stage fam-${family} is-${stage.status}${isSmall ? ' small' : ''}`} aria-live="polite" aria-label="What the agent is doing">
      <p className="stage-status"><span className="pulse" aria-hidden="true" />{STATUS_TEXT[stage.status]}</p>
      <p className="stage-tool">
        {s ? <><span className="stage-icon"><ToolIcon name={s.name} /></span>Step {s.n}: {TOOL_TITLES[s.name] ?? s.name}</> : 'Starting the investigation'}
      </p>
      {!isSmall && stage.note && <blockquote className="stage-note">{stage.note}</blockquote>}
      <p className="stage-result">{resultLine(stage)}</p>
    </section>
  );
}

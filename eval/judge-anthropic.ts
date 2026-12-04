import Anthropic from '@anthropic-ai/sdk';
import { OPUS, opusCostUsd } from '../src/agent/anthropic.ts';
import { addUsage, ZERO_USAGE, type Usage } from '../src/agent/model.ts';
import type { Judge } from './narrative.ts';

const MAX_TOKENS = 16_000;

// Same model as the agent, so scores carry self-grading bias; a person reviews any score change.
export function anthropicJudge(apiKey: string): { judge: Judge; model: string; spentUsd: () => number } {
  const client = new Anthropic({ apiKey });
  let usage: Usage = ZERO_USAGE;
  const judge: Judge = async (system, user, schema) => {
    const res = await client.beta.messages.create({
      model: OPUS,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    usage = addUsage(usage, {
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
      cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0,
    });
    if (res.stop_reason === 'refusal') throw new Error('judge declined to grade this report');
    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    return JSON.parse(text) as unknown;
  };
  return { judge, model: OPUS, spentUsd: () => opusCostUsd(usage) };
}

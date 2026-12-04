import Anthropic from '@anthropic-ai/sdk';
import type { BetaContentBlock, BetaMessageParam, BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { ModelBackend, ModelSession, ModelStep, ToolDef, ToolResult, Usage } from './model.ts';

export const OPUS = 'claude-opus-5-5';
const MAX_TOKENS = 16_000;
// USD per million tokens for claude-opus-5-5 (cache write assumed at 1.25x input).
const PRICE = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 };
const BETAS = ['server-side-fallback-2026-07-01', 'thinking-display-updates-2026-08-18'];

export function opusCostUsd(u: Usage): number {
  return (u.inputTokens * PRICE.input + u.outputTokens * PRICE.output + u.cacheReadTokens * PRICE.cacheRead + u.cacheWriteTokens * PRICE.cacheWrite) / 1e6;
}

export function anthropicBackend(apiKey: string, effort: 'low' | 'medium' | 'high' = 'medium'): ModelBackend {
  const client = new Anthropic({ apiKey });
  return {
    name: `${OPUS} (effort ${effort})`,
    start: (system, userMessage, tools) => new AnthropicSession(client, system, userMessage, tools, effort),
    costUsd: opusCostUsd,
  };
}

class AnthropicSession implements ModelSession {
  private readonly messages: BetaMessageParam[];
  private readonly tools: BetaTool[];
  private readonly client: Anthropic;
  private readonly system: string;
  private readonly effort: 'low' | 'medium' | 'high';

  constructor(client: Anthropic, system: string, userMessage: string, tools: readonly ToolDef[], effort: 'low' | 'medium' | 'high') {
    this.client = client;
    this.system = system;
    this.effort = effort;
    this.messages = [{ role: 'user', content: userMessage }];
    this.tools = tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as BetaTool['input_schema'],
      strict: true,
    }));
  }

  async step(signal: AbortSignal): Promise<ModelStep> {
    const res = await this.client.beta.messages.create({
      model: OPUS,
      max_tokens: MAX_TOKENS,
      system: this.system,
      tools: this.tools,
      tool_choice: { type: 'auto' },
      messages: this.messages,
      thinking: { type: 'adaptive', display: 'updates' },
      output_config: { effort: this.effort },
      cache_control: { type: 'ephemeral' },
      betas: BETAS,
      fallbacks: 'default',
    }, { signal });
    // Append-only history: the full content (thinking included) goes back unchanged.
    this.messages.push({ role: 'assistant', content: res.content });
    const blocks: BetaContentBlock[] = res.content;
    return {
      stopReason: mapStop(res.stop_reason),
      notes: blocks.flatMap((b) => (b.type === 'thinking' && b.thinking.trim() ? [b.thinking.trim()] : [])),
      text: blocks.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n'),
      toolCalls: blocks.flatMap((b) => (b.type === 'tool_use' ? [{ id: b.id, name: b.name, input: b.input }] : [])),
      usage: {
        inputTokens: res.usage.input_tokens,
        outputTokens: res.usage.output_tokens,
        cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0,
      },
      refusalCategory: res.stop_details?.category ?? null,
    };
  }

  addToolResults(results: readonly ToolResult[]): void {
    this.messages.push({
      role: 'user',
      content: results.map((r) => ({ type: 'tool_result' as const, tool_use_id: r.id, content: r.content, is_error: r.isError })),
    });
  }
}

function mapStop(reason: string | null): ModelStep['stopReason'] {
  if (reason === 'tool_use' || reason === 'end_turn' || reason === 'refusal' || reason === 'max_tokens') return reason;
  return 'other';
}

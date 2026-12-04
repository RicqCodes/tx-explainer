// Provider-neutral model interface. The Anthropic backend is the baseline; a
// fine-tuned open-weight model plugs in by implementing the same two types.

export type ToolDef = { name: string; description: string; inputSchema: Record<string, unknown> };
export type ToolCall = { id: string; name: string; input: unknown };
export type ToolResult = { id: string; content: string; isError: boolean };
export type Usage = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number };

export type ModelStep = {
  stopReason: 'tool_use' | 'end_turn' | 'refusal' | 'max_tokens' | 'other';
  notes: string[];
  text: string;
  toolCalls: ToolCall[];
  usage: Usage;
  refusalCategory: string | null;
};

export interface ModelSession {
  step(signal: AbortSignal): Promise<ModelStep>;
  addToolResults(results: readonly ToolResult[]): void;
}

export interface ModelBackend {
  readonly name: string;
  start(system: string, userMessage: string, tools: readonly ToolDef[]): ModelSession;
  costUsd(usage: Usage): number;
}

export const ZERO_USAGE: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

/**
 * Current Claude models, the one place model names and API ids live.
 * Guides import from here so a model change is a one-file edit.
 * Source: the "Latest models" table on the models overview page.
 * No prices are stored; link PRICING_URL instead.
 */
export interface ClaudeModel {
  name: string;
  id: string;
}

export const CLAUDE_MODELS_AS_OF = "2026-12-06";
export const CLAUDE_MODELS_SOURCE_URL =
  "https://platform.claude.com/docs/en/about-claude/models/overview";
export const CLAUDE_PRICING_URL =
  "https://platform.claude.com/docs/en/about-claude/pricing";

export const CLAUDE_MODELS = {
  fable: { name: "Claude Fable 5.2", id: "claude-fable-5-2" },
  opus: { name: "Claude Opus 5.5", id: "claude-opus-5-5" },
  sonnet: { name: "Claude Sonnet 5.5", id: "claude-sonnet-5-5" },
  haiku: { name: "Claude Haiku 5.5", id: "claude-haiku-5-5" },
} as const satisfies Record<string, ClaudeModel>;

export const CLAUDE_MODEL_LIST: ReadonlyArray<ClaudeModel> =
  Object.values(CLAUDE_MODELS);

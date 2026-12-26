/**
 * phChat model catalog — verified against https://tokenharbor.ai/v1/models
 * and the live TokenHarbor model catalog on 2026-12-26.
 *
 * This file is the single source of truth for:
 *  - which models the phChat server will proxy to TokenHarbor
 *  - how models are labelled in the UI (Free / Agent Pass)
 *  - which models accept image input
 *
 * Every model is served through the OpenAI-compatible provider
 * (TokenHarbor: https://tokenharbor.ai/v1/chat/completions).
 * Models that are not covered by the free allowance or by Agent Pass are
 * intentionally NOT listed here and are rejected server-side.
 */

export type PhChatModelTier = "free" | "agent-pass";

export interface PhChatModel {
  /** Exact model id accepted by TokenHarbor */
  id: string;
  /** Human readable base name */
  label: string;
  tier: PhChatModelTier;
  /** Whether the model accepts image input (verified from TokenHarbor catalog) */
  vision: boolean;
  /** Whether the model exposes reasoning effort / reasoning output */
  reasoning: boolean;
  /** Context window in tokens */
  contextLength: number;
}

export const PCHAT_FREE_MODELS: PhChatModel[] = [
  {
    id: "deepseek-v4.1-flash:free",
    label: "DeepSeek V4.1 Flash",
    tier: "free",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "mimo-v2.5:free",
    label: "MiMo V2.5",
    tier: "free",
    vision: true,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "mimo-v2.6-flash:free",
    label: "MiMo V2.6 Flash",
    tier: "free",
    vision: true,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "deepseek-v4-flash:free",
    label: "DeepSeek V4 Flash",
    tier: "free",
    vision: false,
    reasoning: false,
    contextLength: 1000000,
  },
];

export const PCHAT_AGENT_PASS_MODELS: PhChatModel[] = [
  {
    id: "claude-haiku-5.5",
    label: "Claude Haiku 5.5",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1000000,
  },
  {
    id: "gpt-6-luna",
    label: "GPT-6 Luna",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1050000,
  },
  {
    id: "gpt-6-luna-fast",
    label: "GPT-6 Luna Fast",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1050000,
  },
  {
    id: "gpt-5.6-luna",
    label: "GPT-5.6 Luna",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1050000,
  },
  {
    id: "gpt-5.6-luna-fast",
    label: "GPT-5.6 Luna Fast",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1050000,
  },
  {
    id: "glm-5.3-flash",
    label: "GLM 5.3 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1000000,
  },
  {
    id: "deepseek-v4.1-flash",
    label: "DeepSeek V4.1 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "deepseek-v4.1-flash-1017",
    label: "DeepSeek V4.1 Flash 1017",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "deepseek-v4.1-flash-1017-fast",
    label: "DeepSeek V4.1 Flash 1017 Fast",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "deepseek-v4.1-flash-1214",
    label: "DeepSeek V4.1 Flash 1214",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "deepseek-v4.1-flash-1214-fast",
    label: "DeepSeek V4.1 Flash 1214 Fast",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "deepseek-v4-flash",
    label: "DeepSeek V4 Flash",
    tier: "agent-pass",
    vision: false,
    reasoning: false,
    contextLength: 1000000,
  },
  {
    id: "deepseek-v3.2",
    label: "DeepSeek V3.2",
    tier: "agent-pass",
    vision: false,
    reasoning: false,
    contextLength: 128000,
  },
  {
    id: "mimo-v2.5",
    label: "MiMo V2.5",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "mimo-v2.5-pro",
    label: "MiMo V2.5 Pro",
    tier: "agent-pass",
    vision: false,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "mimo-v2.6-flash",
    label: "MiMo V2.6 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "qwen3.6-flash",
    label: "Qwen3.6 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1000000,
  },
  {
    id: "qwen3.7-flash",
    label: "Qwen3.7 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1000000,
  },
  {
    id: "qwen3.8-flash",
    label: "Qwen3.8 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1000000,
  },
  {
    id: "qwen4-35b-a3b",
    label: "Qwen4 35B A3B",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "minimax-m3.1-flash",
    label: "Minimax M3.1 Flash",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1000000,
  },
  {
    id: "muse-ember",
    label: "Muse Ember",
    tier: "agent-pass",
    vision: true,
    reasoning: true,
    contextLength: 1048576,
  },
  {
    id: "muse-ember-1.1",
    label: "Muse Ember 1.1",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 1048576,
  },
  {
    id: "subq-savant-1.5",
    label: "Subq Savant 1.5",
    tier: "agent-pass",
    vision: true,
    reasoning: false,
    contextLength: 4194304,
  },
];

export const PCHAT_MODELS: PhChatModel[] = [
  ...PCHAT_FREE_MODELS,
  ...PCHAT_AGENT_PASS_MODELS,
];

export const PCHAT_DEFAULT_MODEL = "deepseek-v4.1-flash:free";

export const PCHAT_TIER_LABEL: Record<PhChatModelTier, string> = {
  free: "Free",
  "agent-pass": "Agent Pass",
};

export function phChatDisplayName(model: PhChatModel): string {
  return `${model.label} (${PCHAT_TIER_LABEL[model.tier]})`;
}

/** All model ids the server is allowed to forward to TokenHarbor. */
export const PCHAT_ALLOWED_MODEL_IDS: ReadonlySet<string> = new Set(
  PCHAT_MODELS.map((m) => m.id),
);

/** Model ids that accept image input. */
export const PCHAT_VISION_MODEL_IDS: string[] = PCHAT_MODELS.filter(
  (m) => m.vision,
).map((m) => m.id);

/**
 * CUSTOM_MODELS value for NextChat. `-all` hides every built-in upstream
 * model, then each verified model is added through the OpenAI-compatible
 * provider with a readable display name.
 */
export const PCHAT_CUSTOM_MODELS = [
  "-all",
  ...PCHAT_MODELS.map((m) => `+${m.id}@OpenAI=${phChatDisplayName(m)}`),
].join(",");

export const PCHAT_VISION_MODELS = PCHAT_VISION_MODEL_IDS.join(",");

export function isAllowedPhChatModel(model: unknown): model is string {
  return typeof model === "string" && PCHAT_ALLOWED_MODEL_IDS.has(model);
}

export function getPhChatModel(model: string): PhChatModel | undefined {
  return PCHAT_MODELS.find((m) => m.id === model);
}

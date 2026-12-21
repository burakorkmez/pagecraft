export type Model = {
  id: string;
  name: string;
  provider: string;
  /** USD per 1M tokens */
  input: number;
  output: number;
  tag?: "Free" | "Cheap" | "Fast" | "Best";
};

// Checked against OpenRouter's model list on 2026-12-21. Free IDs change often.
export const MODELS: Model[] = [
  { id: "z-ai/glm-5.3:free", name: "GLM 5.3", provider: "Z.ai", input: 0, output: 0, tag: "Free" },
  { id: "nvidia/nemotron-3.5-super-vl:free", name: "Nemotron 3.5 Super", provider: "NVIDIA", input: 0, output: 0, tag: "Free" },
  { id: "deepseek/deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash", provider: "DeepSeek", input: 0.13, output: 0.59, tag: "Cheap" },
  { id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", provider: "Anthropic", input: 0.1, output: 0.5, tag: "Fast" },
  { id: "anthropic/claude-sonnet-5.5", name: "Claude Sonnet 5.5", provider: "Anthropic", input: 2, output: 10, tag: "Best" },
  { id: "openai/gpt-6.2-sol", name: "GPT-6.2 Sol", provider: "OpenAI", input: 2, output: 10 },
  { id: "openai/gpt-6.3-astra", name: "GPT-6.3 Astra", provider: "OpenAI", input: 8, output: 40 },
];

export const DEFAULT_MODEL = MODELS[0].id;

export const getModel = (id: string) => MODELS.find((m) => m.id === id) ?? MODELS[0];

export const formatCost = (usd: number) =>
  usd === 0 ? "$0.00" : usd < 0.01 ? `$${usd.toFixed(4)}` : `$${usd.toFixed(3)}`;

export const formatDuration = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

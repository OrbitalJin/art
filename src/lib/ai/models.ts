import { isGatewayModelAllowed } from "./model-policy";

export type ModelTier = 1 | 2 | 3;
export type PresetModelId = "model-1" | "model-2" | "model-3";
/** A preset id (`model-1`…) or a gateway slug (`anthropic/claude-…`). */
export type ModelId = string;

/** The model slug passed to the AI Gateway. */
export type ModelType = string;

export interface Model {
  id: PresetModelId;
  tier: ModelTier;
  type: ModelType;
  displayName: string;
  description: string;
  context: number;
}

export const MODELS: readonly Model[] = [
  {
    tier: 1,
    id: "model-1",
    type: "zai/glm-5.3-flash",
    displayName: "Monet",
    description:
      "Fast, lightweight, and responsive. Best for quick questions, drafting, and everyday chat.",
    context: 1_000_000,
  },
  {
    tier: 2,
    id: "model-2",
    type: "deepseek/deepseek-v4.1-flash",
    displayName: "Voltaire",
    description:
      "Sharper and more composed. Better at structured writing, synthesis, and connecting ideas clearly.",
    context: 1_000_000,
  },
  {
    tier: 3,
    id: "model-3",
    type: "openai/gpt-6-luna",
    displayName: "Chopin",
    description:
      "Most capable and deliberate. Best for nuanced reasoning, polished writing, and more demanding tasks.",
    context: 1_000_000,
  },
];

export const DEFAULT_MODEL_ID: PresetModelId = "model-1";
export const DEFAULT_MODEL = MODELS[0];

export const isPresetModelId = (
  id: string | undefined,
): id is PresetModelId => MODELS.some((model) => model.id === id);

export const presetById = (id: string | undefined): Model | undefined =>
  MODELS.find((model) => model.id === id);

/** Preset ids resolve to their gateway slug; raw slugs pass through. */
export const gatewayModelIdFor = (id: ModelId | undefined): ModelType => {
  if (!id) return DEFAULT_MODEL.type;
  return presetById(id)?.type ?? id;
};

export const GATEWAY_MODEL_ID_PATTERN =
  /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._:-]*$/i;

/** Accepts a known preset id or a syntactically valid gateway slug. */
export const isValidModelId = (id: string): boolean =>
  isPresetModelId(id) || GATEWAY_MODEL_ID_PATTERN.test(id);

/** Policy check by canonical id; presets are checked as their gateway slug. */
export const isModelIdAllowed = (id: ModelId | undefined): boolean =>
  Boolean(id) && isGatewayModelAllowed(gatewayModelIdFor(id));

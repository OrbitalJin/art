import { z } from "zod";
import { nativeFetch } from "@/lib/native-fetch";
import {
  MODEL_POLICY,
  isGatewayModelAllowed,
  providerOf,
  type ModelPolicy,
} from "./model-policy";

export const GATEWAY_MODELS_URL = "https://ai-gateway.vercel.sh/v1/models";

export type ProviderLogoId =
  | "openai"
  | "anthropic"
  | "gemini"
  | "xai"
  | "deepseek"
  | "moonshot"
  | "qwen"
  | "zhipu";

export interface ProviderMeta {
  name: string;
  logo: ProviderLogoId | null;
}

const PROVIDER_META: Record<string, ProviderMeta> = {
  openai: { name: "OpenAI", logo: "openai" },
  anthropic: { name: "Anthropic", logo: "anthropic" },
  google: { name: "Google", logo: "gemini" },
  spacexai: { name: "xAI", logo: "xai" },
  deepseek: { name: "DeepSeek", logo: "deepseek" },
  moonshotai: { name: "Moonshot AI", logo: "moonshot" },
  alibaba: { name: "Qwen", logo: "qwen" },
  zai: { name: "Z.ai", logo: "zhipu" },
};

const titleCase = (slug: string): string =>
  slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");

export const providerMeta = (provider: string): ProviderMeta =>
  PROVIDER_META[provider.toLowerCase()] ?? {
    name: titleCase(provider),
    logo: null,
  };

export interface GatewayModel {
  /** Gateway slug, e.g. `anthropic/claude-sonnet-5.5`. */
  id: string;
  provider: string;
  name: string;
  description: string;
  context: number;
  /** USD per 1M input tokens; null when the catalog omits pricing. */
  inputPrice: number | null;
  /** USD per 1M output tokens; null when the catalog omits pricing. */
  outputPrice: number | null;
  tags: readonly string[];
  released: number;
}

const rawModelSchema = z.object({
  id: z.string(),
  name: z.string().catch(""),
  description: z.string().nullish(),
  context_window: z.number().nullish(),
  type: z.string().nullish(),
  owned_by: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  released: z.number().nullish(),
  pricing: z
    .object({
      input: z.string().nullish(),
      output: z.string().nullish(),
    })
    .nullish(),
});

const catalogSchema = z.object({
  data: z.array(rawModelSchema),
});

type RawModel = z.infer<typeof rawModelSchema>;

const parsePrice = (value: string | null | undefined): number | null => {
  if (value == null || value === "") return null;
  const price = Number.parseFloat(value) * 1_000_000;
  return Number.isFinite(price) ? price : null;
};

const normalizeModel = (model: RawModel): GatewayModel => {
  const provider = (model.owned_by || providerOf(model.id)).toLowerCase();
  return {
    id: model.id,
    provider,
    name: model.name || model.id,
    description: (model.description ?? "").replace(/\s+/g, " ").trim(),
    context: model.context_window ?? 0,
    inputPrice: parsePrice(model.pricing?.input),
    outputPrice: parsePrice(model.pricing?.output),
    tags: model.tags ?? [],
    released: model.released ?? 0,
  };
};

/** Normalize a raw `/v1/models` response; keeps language models only. */
export const normalizeGatewayModels = (input: unknown): GatewayModel[] => {
  const parsed = catalogSchema.parse(input);
  return parsed.data
    .filter((model) => model.type === "language")
    .map(normalizeModel);
};

export const fetchGatewayModels = async (
  fetchFn: typeof fetch = nativeFetch,
): Promise<GatewayModel[]> => {
  const response = await fetchFn(GATEWAY_MODELS_URL, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Couldn't load models (${response.status})`);
  }
  return normalizeGatewayModels(await response.json());
};

/** Art always sends tools, so tool-less language models are not chat-eligible. */
export const isChatEligibleModel = (model: GatewayModel): boolean =>
  model.tags.includes("tool-use");

/** Visibility is eligibility plus the provider/model policy. */
export const selectVisibleGatewayModels = (
  models: readonly GatewayModel[],
  policy: ModelPolicy = MODEL_POLICY,
): GatewayModel[] =>
  models.filter(
    (model) =>
      isChatEligibleModel(model) && isGatewayModelAllowed(model.id, policy),
  );

export const sortModelsNewest = (
  models: readonly GatewayModel[],
): GatewayModel[] =>
  [...models].sort(
    (a, b) => b.released - a.released || a.name.localeCompare(b.name),
  );

export type PriceTier = 1 | 2 | 3;

export const priceTierOf = (outputPrice: number | null): PriceTier =>
  outputPrice !== null && outputPrice >= 10
    ? 3
    : outputPrice !== null && outputPrice >= 1
      ? 2
      : 1;

export const formatPriceTier = (tier: PriceTier): string => "$".repeat(tier);

export const formatContext = (context: number): string => {
  if (!context) return "—";
  if (context >= 1_000_000) {
    const millions = context / 1_000_000;
    return `${
      Math.abs(millions - Math.round(millions)) < 0.005
        ? Math.round(millions)
        : millions.toFixed(2).replace(/0$/, "")
    }M`;
  }
  if (context >= 1000) return `${Math.round(context / 1000)}K`;
  return String(context);
};

export const matchesModelQuery = (model: GatewayModel, query: string): boolean => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const provider = providerMeta(model.provider).name;
  return `${model.name} ${model.id} ${model.description} ${provider}`
    .toLowerCase()
    .includes(q);
};

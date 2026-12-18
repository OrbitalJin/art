import {
  gatewayModelIdFor,
  presetById,
  type ModelId,
} from "./models";
import {
  priceTierOf,
  providerMeta,
  type GatewayModel,
  type PriceTier,
} from "./gateway-catalog";
import { providerOf } from "./model-policy";

export interface ModelDisplay {
  id: ModelId;
  gatewayId: string;
  /** Preset name when the id is a preset, otherwise the gateway catalog name. */
  name: string;
  gatewayName: string;
  provider: string;
  providerName: string;
  description: string;
  context: number;
  priceTier: PriceTier;
  /** Keeps Art's existing premium tint for Chopin (tier 3). */
  premium: boolean;
  isPreset: boolean;
}

const humanizeGatewayId = (gatewayId: string): string => {
  const slug = gatewayId.includes("/")
    ? gatewayId.slice(gatewayId.indexOf("/") + 1)
    : gatewayId;
  return slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) =>
      /^\d/.test(word) ? word : word[0].toUpperCase() + word.slice(1),
    )
    .join(" ");
};

/** Resolve an id against the catalog, falling back to presets and then the id. */
export const modelDisplayOf = (
  id: ModelId | undefined,
  models: readonly GatewayModel[],
): ModelDisplay => {
  const gatewayId = gatewayModelIdFor(id);
  const preset = presetById(id);
  const gateway = models.find((model) => model.id === gatewayId);
  const provider = providerOf(gatewayId);
  const providerName = providerMeta(provider).name;
  const priceTier: PriceTier =
    gateway?.outputPrice != null
      ? priceTierOf(gateway.outputPrice)
      : preset
        ? preset.tier
        : 1;

  if (preset) {
    return {
      id: preset.id,
      gatewayId,
      name: preset.displayName,
      gatewayName: gateway?.name ?? humanizeGatewayId(gatewayId),
      provider,
      providerName,
      description: preset.description,
      context: gateway?.context ?? preset.context,
      priceTier,
      premium: preset.tier === 3,
      isPreset: true,
    };
  }

  if (gateway) {
    return {
      id: gateway.id,
      gatewayId,
      name: gateway.name,
      gatewayName: gateway.name,
      provider: gateway.provider,
      providerName,
      description: gateway.description,
      context: gateway.context,
      priceTier,
      premium: priceTier === 3,
      isPreset: false,
    };
  }

  return {
    id: id ?? gatewayId,
    gatewayId,
    name: humanizeGatewayId(gatewayId),
    gatewayName: humanizeGatewayId(gatewayId),
    provider,
    providerName,
    description: "",
    context: 0,
    priceTier,
    premium: false,
    isPreset: false,
  };
};

export const modelNameOf = (
  id: ModelId | undefined,
  models: readonly GatewayModel[],
): string => modelDisplayOf(id, models).name;

export const modelContextLimit = (
  id: ModelId | undefined,
  models: readonly GatewayModel[],
): number => modelDisplayOf(id, models).context;

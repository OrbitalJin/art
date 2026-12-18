import { describe, expect, test } from "bun:test";
import { modelDisplayOf } from "./model-display";
import {
  DEFAULT_MODEL_ID,
  gatewayModelIdFor,
  isModelIdAllowed,
  isPresetModelId,
  isValidModelId,
} from "./models";
import type { GatewayModel } from "./gateway-catalog";

const astra: GatewayModel = {
  id: "openai/gpt-6.3-astra",
  provider: "openai",
  name: "GPT-6.3 Astra",
  description: "Frontier reasoning.",
  context: 1_050_000,
  inputPrice: 8,
  outputPrice: 40,
  tags: ["reasoning", "tool-use", "vision"],
  released: 100,
};

describe("models", () => {
  test("presets map to gateway slugs; raw slugs pass through", () => {
    expect(DEFAULT_MODEL_ID).toBe("model-1");
    expect(isPresetModelId("model-2")).toBe(true);
    expect(isPresetModelId("openai/gpt-6.3-astra")).toBe(false);
    expect(gatewayModelIdFor("model-1")).toBe("zai/glm-5.3-flash");
    expect(gatewayModelIdFor("anthropic/claude-sonnet-5.5")).toBe(
      "anthropic/claude-sonnet-5.5",
    );
  });

  test("id validation and policy", () => {
    expect(isValidModelId("model-3")).toBe(true);
    expect(isValidModelId("google/gemini-4-neon")).toBe(true);
    expect(isValidModelId("not a model")).toBe(false);
    expect(isValidModelId("")).toBe(false);

    expect(isModelIdAllowed("model-1")).toBe(true);
    expect(isModelIdAllowed("openai/gpt-6.3-astra")).toBe(true);
    expect(isModelIdAllowed("meta/muse-wonder")).toBe(false);
    expect(isModelIdAllowed("mistral/mistral-5-flash")).toBe(false);
    expect(isModelIdAllowed("openai/gpt-6.3-astra-batch")).toBe(false);
    // Monet maps to Z.ai, which is in the allowlist.
    expect(isModelIdAllowed("model-1")).toBe(true);
  });

  test("display resolves presets, catalog models, and unknown ids", () => {
    const monet = modelDisplayOf("model-1", []);
    expect(monet.name).toBe("Monet");
    expect(monet.isPreset).toBe(true);
    expect(monet.premium).toBe(false);
    expect(monet.context).toBe(1_000_000);
    expect(monet.gatewayName).toBe("Glm 5.3 Flash");

    const chopin = modelDisplayOf("model-3", []);
    expect(chopin.premium).toBe(true);

    const raw = modelDisplayOf("openai/gpt-6.3-astra", [astra]);
    expect(raw.name).toBe("GPT-6.3 Astra");
    expect(raw.providerName).toBe("OpenAI");
    expect(raw.context).toBe(1_050_000);
    expect(raw.priceTier).toBe(3);
    expect(raw.premium).toBe(true);

    const presetWithCatalog = modelDisplayOf("model-1", [
      {
        ...astra,
        id: "zai/glm-5.3-flash",
        provider: "zai",
        name: "GLM 5.3 Flash",
        outputPrice: 0.5,
      },
    ]);
    expect(presetWithCatalog.gatewayName).toBe("GLM 5.3 Flash");
    expect(presetWithCatalog.priceTier).toBe(1);

    const unknown = modelDisplayOf("mystery/model-x", []);
    expect(unknown.name).toBe("Model X");
    expect(unknown.providerName).toBe("Mystery");
    expect(unknown.context).toBe(0);
  });
});

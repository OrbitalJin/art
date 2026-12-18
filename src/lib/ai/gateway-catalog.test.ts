import { describe, expect, test } from "bun:test";
import {
  fetchGatewayModels,
  formatContext,
  formatPriceTier,
  matchesModelQuery,
  normalizeGatewayModels,
  priceTierOf,
  selectVisibleGatewayModels,
  sortModelsNewest,
  type GatewayModel,
} from "./gateway-catalog";
import type { ModelPolicy } from "./model-policy";

const rawCatalog = {
  data: [
    {
      id: "openai/gpt-6.3-astra",
      name: "GPT-6.3 Astra",
      description: "  Frontier   reasoning. ",
      context_window: 1_050_000,
      type: "language",
      owned_by: "openai",
      tags: ["reasoning", "tool-use", "vision"],
      released: 100,
      pricing: { input: "0.000008", output: "0.00004" },
    },
    {
      id: "openai/gpt-6.3-astra-batch",
      name: "GPT-6.3 Astra (Batch)",
      type: "language",
      owned_by: "openai",
      tags: ["reasoning", "tool-use"],
      released: 100,
      pricing: { input: "0.000004", output: "0.00002" },
    },
    {
      id: "meta/muse-wonder",
      name: "Muse Wonder",
      type: "language",
      owned_by: "meta",
      tags: ["reasoning", "tool-use"],
      released: 200,
      pricing: { input: "0.000002", output: "0.00002" },
    },
    {
      id: "google/gemini-nano-banana",
      name: "Nano Banana",
      type: "language",
      owned_by: "google",
      tags: ["vision", "image-generation"],
      released: 300,
      pricing: null,
    },
    {
      id: "alibaba/qwen3.8-max",
      name: "Qwen3.8 Max",
      type: "language",
      owned_by: "alibaba",
      tags: ["reasoning", "tool-use"],
      released: 150,
      pricing: { input: "0.000001", output: "0.000004" },
    },
    {
      id: "openai/gpt-image-2",
      name: "GPT Image",
      type: "image",
      owned_by: "openai",
      tags: [],
      released: 400,
    },
  ],
};

describe("gateway catalog", () => {
  test("normalizes language models and parses per-million prices", () => {
    const models = normalizeGatewayModels(rawCatalog);
    const astra = models.find((model) => model.id === "openai/gpt-6.3-astra");

    expect(models.map((model) => model.id)).not.toContain("openai/gpt-image-2");
    expect(models).toHaveLength(5);
    expect(astra).toEqual({
      id: "openai/gpt-6.3-astra",
      provider: "openai",
      name: "GPT-6.3 Astra",
      description: "Frontier reasoning.",
      context: 1_050_000,
      inputPrice: 8,
      outputPrice: 40,
      tags: ["reasoning", "tool-use", "vision"],
      released: 100,
    });
  });

  test("visibility applies eligibility and policy", () => {
    const models = normalizeGatewayModels(rawCatalog);
    const policy: ModelPolicy = {
      enabledProviders: ["openai", "google", "alibaba"],
      bannedProviders: [],
      bannedModels: ["*/*-batch"],
    };

    expect(selectVisibleGatewayModels(models, policy).map((m) => m.id)).toEqual([
      "openai/gpt-6.3-astra",
      "alibaba/qwen3.8-max",
    ]);
  });

  test("price tiers and context formatting", () => {
    expect(priceTierOf(0.99)).toBe(1);
    expect(priceTierOf(1)).toBe(2);
    expect(priceTierOf(9.99)).toBe(2);
    expect(priceTierOf(10)).toBe(3);
    expect(priceTierOf(null)).toBe(1);
    expect(formatPriceTier(3)).toBe("$$$");
    expect(formatContext(1_000_000)).toBe("1M");
    expect(formatContext(1_050_000)).toBe("1.05M");
    expect(formatContext(262_000)).toBe("262K");
    expect(formatContext(0)).toBe("—");
  });

  test("search and newest-first sorting", () => {
    const models = normalizeGatewayModels(rawCatalog);
    expect(models.filter((m) => matchesModelQuery(m, "qwen")).map((m) => m.id)).toEqual([
      "alibaba/qwen3.8-max",
    ]);
    expect(
      models
        .filter((m) => m.provider === "openai" && !m.id.endsWith("-batch"))
        .filter((m) => matchesModelQuery(m, "openai")).length,
    ).toBe(1);
    expect(sortModelsNewest(models).map((m) => m.id)[0]).toBe(
      "google/gemini-nano-banana",
    );
  });

  test("fetch uses the public models endpoint", async () => {
    let seenUrl = "";
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seenUrl = String(input);
      return new Response(JSON.stringify(rawCatalog), { status: 200 });
    }) as typeof fetch;

    const models: GatewayModel[] = await fetchGatewayModels(fakeFetch);
    expect(seenUrl).toBe("https://ai-gateway.vercel.sh/v1/models");
    expect(models).toHaveLength(5);
  });
});

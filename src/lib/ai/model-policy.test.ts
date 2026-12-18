import { describe, expect, test } from "bun:test";
import {
  TOP_PROVIDERS,
  isGatewayModelAllowed,
  matchesModelPattern,
  providerOf,
  type ModelPolicy,
} from "./model-policy";

describe("model policy", () => {
  test("exposes only the eight supported providers", () => {
    expect(TOP_PROVIDERS).toEqual([
      "openai",
      "anthropic",
      "google",
      "spacexai",
      "deepseek",
      "moonshotai",
      "alibaba",
      "zai",
    ]);
    expect(TOP_PROVIDERS).not.toContain("meta");
    expect(TOP_PROVIDERS).not.toContain("mistral");
  });

  test("allows top providers and rejects providers outside the list", () => {
    expect(isGatewayModelAllowed("openai/gpt-6.3-astra")).toBe(true);
    expect(isGatewayModelAllowed("alibaba/qwen3.8-max")).toBe(true);
    expect(isGatewayModelAllowed("zai/glm-5.3-flash")).toBe(true);
    expect(isGatewayModelAllowed("meta/llama-4-maverick")).toBe(false);
    expect(isGatewayModelAllowed("mistral/mistral-5-flash")).toBe(false);
    expect(isGatewayModelAllowed("cohere/command-a")).toBe(false);
    expect(isGatewayModelAllowed("")).toBe(false);
  });

  test("bans batch variants by default", () => {
    expect(isGatewayModelAllowed("openai/gpt-6.3-astra")).toBe(true);
    expect(isGatewayModelAllowed("openai/gpt-6.3-astra-batch")).toBe(false);
    expect(isGatewayModelAllowed("anthropic/claude-fable-5.2-batch")).toBe(
      false,
    );
  });

  test("matches exact ids and inherited provider bans", () => {
    const policy: ModelPolicy = {
      enabledProviders: ["openai", "anthropic"],
      bannedProviders: ["anthropic"],
      bannedModels: ["openai/gpt-6.3-*"],
    };

    expect(isGatewayModelAllowed("openai/gpt-6.3-astra", policy)).toBe(false);
    expect(isGatewayModelAllowed("openai/gpt-6.2-astra", policy)).toBe(true);
    expect(isGatewayModelAllowed("anthropic/claude-sonnet-5.5", policy)).toBe(
      false,
    );
    expect(isGatewayModelAllowed("google/gemini-4-neon", policy)).toBe(false);
  });

  test("pattern matching and provider extraction", () => {
    expect(matchesModelPattern("openai/gpt-6.3-astra-batch", "*/*-batch")).toBe(
      true,
    );
    expect(
      matchesModelPattern("anthropic/claude-fable-5.2", "anthropic/claude-*"),
    ).toBe(true);
    expect(matchesModelPattern("openai/gpt-6.3-astra", "*/*-batch")).toBe(false);
    expect(providerOf("openai/gpt-6.3-astra")).toBe("openai");
    expect(providerOf("weird-id")).toBe("weird-id");
  });
});

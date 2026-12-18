/**
 * Which gateway models the picker exposes. Kept free of React and store
 * imports so the same data can be shared with a key resolver later.
 */
export interface ModelPolicy {
  /** Provider slugs allowed in the picker, in rail order. */
  enabledProviders: readonly string[];
  /** Provider slugs hidden even if they appear in `enabledProviders`. */
  bannedProviders: readonly string[];
  /** Exact gateway ids or `*` globs, matched against the resolved gateway id. */
  bannedModels: readonly string[];
}

/** The eight providers shown in the picker, in rail order. */
export const TOP_PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "spacexai",
  "deepseek",
  "moonshotai",
  "alibaba",
  "zai",
] as const;

export const MODEL_POLICY: ModelPolicy = {
  enabledProviders: TOP_PROVIDERS,
  bannedProviders: [],
  bannedModels: ["*/*-batch"],
};

export const providerOf = (gatewayId: string): string => {
  const slash = gatewayId.indexOf("/");
  return (slash === -1 ? gatewayId : gatewayId.slice(0, slash)).toLowerCase();
};

const patternCache = new Map<string, RegExp>();

const compilePattern = (pattern: string): RegExp => {
  const cached = patternCache.get(pattern);
  if (cached) return cached;

  const escaped = pattern
    .toLowerCase()
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  const regex = new RegExp(`^${escaped}$`);
  patternCache.set(pattern, regex);
  return regex;
};

export const matchesModelPattern = (
  gatewayId: string,
  pattern: string,
): boolean => compilePattern(pattern).test(gatewayId.toLowerCase());

/**
 * Policy check for a resolved gateway id (for presets, pass the mapped slug).
 * Missing or empty ids are never allowed.
 */
export const isGatewayModelAllowed = (
  gatewayId: string,
  policy: ModelPolicy = MODEL_POLICY,
): boolean => {
  const id = gatewayId.trim().toLowerCase();
  if (!id) return false;

  const provider = providerOf(id);
  const enabled = policy.enabledProviders.map((p) => p.toLowerCase());
  const bannedProviders = policy.bannedProviders.map((p) => p.toLowerCase());

  if (!enabled.includes(provider)) return false;
  if (bannedProviders.includes(provider)) return false;
  if (policy.bannedModels.some((pattern) => matchesModelPattern(id, pattern))) {
    return false;
  }
  return true;
};

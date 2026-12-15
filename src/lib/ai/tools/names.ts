/**
 * The one door for tool ids recorded before the search tools were renamed.
 * Anything that reads a persisted tool name should canonicalise through this
 * before looking it up.
 */
export const LEGACY_TOOL_NAMES: Record<string, string> = {
  exa_search: "web_search",
  exa_fetch: "fetch_page",
  exa_news: "news_search",
};

export const canonicalToolName = (name: string): string =>
  LEGACY_TOOL_NAMES[name] ?? name;

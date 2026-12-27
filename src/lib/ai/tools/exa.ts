import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { nativeFetch } from "@/lib/native-fetch";
import { useSettingsStore } from "@/lib/store/use-settings-store";

export const ExaTools = {
  web: "web_search",
  news: "news_search",
  fetch: "fetch_page",
} as const;


const EXA_SEARCH_URL = "https://api.exa.ai/search";
const EXA_CONTENTS_URL = "https://api.exa.ai/contents";

const DEFAULT_RESULTS = 6;
const DEFAULT_MAX_CHARACTERS = 8000;

export const exaResultSchema = z.object({
  title: z.string().nullable(),
  url: z.string().nullable(),
  publishedDate: z.string().nullable(),
  author: z.string().nullable(),
  text: z.string().nullable(),
});

export type ExaResult = z.infer<typeof exaResultSchema>;

export const exaSearchInputSchema = z.object({
  query: z
    .string()
    .min(1)
    .describe(
      "Natural-language search query with the subject and any useful qualifiers.",
    ),
  numResults: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe("How many results to return. Defaults to 6."),
  includeDomains: z
    .array(z.string())
    .optional()
    .describe("Restrict results to these domains, e.g. ['arxiv.org']."),
});

export const exaNewsInputSchema = exaSearchInputSchema.extend({
  startPublishedDate: z
    .string()
    .optional()
    .describe(
      "Only return articles published on or after this ISO date (YYYY-MM-DD).",
    ),
});

export const exaFetchInputSchema = z.object({
  urls: z
    .array(z.string())
    .min(1)
    .max(10)
    .describe("Absolute URLs to fetch and extract the readable content from."),
  maxCharacters: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Cap the extracted text per page. Defaults to 8000."),
});

export const exaSearchOutputSchema = z.object({
  query: z.string(),
  results: z.array(exaResultSchema),
  error: z.string().optional(),
});

export const exaFetchOutputSchema = z.object({
  urls: z.array(z.string()),
  results: z.array(exaResultSchema),
  error: z.string().optional(),
});

export type ExaSearchOutput = z.infer<typeof exaSearchOutputSchema>;
export type ExaFetchOutput = z.infer<typeof exaFetchOutputSchema>;
export type ExaSearchInput = z.infer<typeof exaSearchInputSchema>;
export type ExaNewsInput = z.infer<typeof exaNewsInputSchema>;
export type ExaFetchInput = z.infer<typeof exaFetchInputSchema>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const firstString = (
  record: Record<string, unknown>,
  keys: readonly string[],
): string | null => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") return value;
  }
  return null;
};

const nonEmptyString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

const textOf = (result: Record<string, unknown>): string | null => {
  if (typeof result.text === "string" && result.text.trim()) return result.text;
  const highlights = Array.isArray(result.highlights)
    ? result.highlights.filter((h): h is string => typeof h === "string")
    : [];
  if (highlights.length) return highlights.join("\n\n");
  return (
    nonEmptyString(result.summary) ??
    nonEmptyString(result.snippet) ??
    nonEmptyString(result.content) ??
    null
  );
};

const normalize = (result: unknown): ExaResult => {
  const record = isRecord(result) ? result : {};
  return {
    title: firstString(record, ["title", "name"]),
    url: firstString(record, ["url", "link", "href"]),
    publishedDate: firstString(record, [
      "publishedDate",
      "published_date",
      "published_at",
      "date",
    ]),
    author: firstString(record, ["author", "source"]),
    text: textOf(record),
  };
};

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

const isExaResult = (value: unknown): value is ExaResult => {
  if (!isRecord(value)) return false;
  return (
    "title" in value &&
    isNullableString(value.title) &&
    "url" in value &&
    isNullableString(value.url) &&
    "publishedDate" in value &&
    isNullableString(value.publishedDate) &&
    "author" in value &&
    isNullableString(value.author) &&
    "text" in value &&
    isNullableString(value.text)
  );
};

const isExaSearchOutput = (value: unknown): value is ExaSearchOutput =>
  isRecord(value) &&
  typeof value.query === "string" &&
  Array.isArray(value.results) &&
  value.results.every(isExaResult) &&
  (value.error === undefined || typeof value.error === "string");

const isExaFetchOutput = (value: unknown): value is ExaFetchOutput =>
  isRecord(value) &&
  Array.isArray(value.urls) &&
  value.urls.every((url) => typeof url === "string") &&
  Array.isArray(value.results) &&
  value.results.every(isExaResult) &&
  (value.error === undefined || typeof value.error === "string");

/**
 * Unwrap the `{ data, error, successful, logId }` envelope older Composio
 * search tools persisted. Nested payloads may carry a second envelope.
 */
const unwrap = (output: unknown): { data: unknown; error?: string } => {
  const outer = isRecord(output) ? output : {};
  const error = typeof outer.error === "string" ? outer.error : undefined;
  let data: unknown = output;
  for (let depth = 0; depth < 2; depth += 1) {
    if (!isRecord(data) || !("data" in data)) break;
    if (!("successful" in data || "logId" in data)) break;
    data = data.data;
  }
  return { data, ...(error !== undefined ? { error } : {}) };
};

const resultsOf = (data: unknown): unknown[] => {
  if (!isRecord(data)) return [];
  for (const key of ["results", "news_results", "citations", "organic_results"]) {
    const value = data[key];
    if (Array.isArray(value)) return value;
  }
  if (isRecord(data.results)) {
    for (const key of [
      "results",
      "news_results",
      "citations",
      "organic_results",
    ]) {
      const value = data.results[key];
      if (Array.isArray(value)) return value;
    }
  }
  return [];
};

/**
 * Normalize a stored search output from any earlier search-tool generation:
 * raw Exa responses, the old normalized `{ results }` shape, or Composio's
 * execution envelope. Current outputs pass through untouched.
 */
export const normalizeExaSearchOutput = (
  output: unknown,
  query = "",
): ExaSearchOutput => {
  if (isExaSearchOutput(output)) return output;
  const { data, error } = unwrap(output);
  const record = isRecord(data) ? data : {};
  const sourceQuery =
    typeof record.query === "string" && record.query ? record.query : query;
  const finalError =
    error ?? (typeof record.error === "string" ? record.error : undefined);
  return {
    query: sourceQuery,
    results: resultsOf(data).map(normalize),
    ...(finalError !== undefined ? { error: finalError } : {}),
  };
};

/** Normalize a stored `fetch_page` output from the older content shapes. */
export const normalizeExaFetchOutput = (
  output: unknown,
  urls: readonly string[] = [],
): ExaFetchOutput => {
  if (isExaFetchOutput(output)) return output;
  const { data, error } = unwrap(output);
  const record = isRecord(data) ? data : {};
  const results = resultsOf(data).map(normalize);
  const declared = Array.isArray(record.urls)
    ? record.urls.filter((url): url is string => typeof url === "string")
    : [];
  const resolvedUrls =
    declared.length > 0
      ? declared
      : urls.length > 0
        ? [...urls]
        : results.flatMap((result) => (result.url ? [result.url] : []));
  const finalError =
    error ?? (typeof record.error === "string" ? record.error : undefined);
  return {
    urls: resolvedUrls,
    results,
    ...(finalError !== undefined ? { error: finalError } : {}),
  };
};

const exaKey = (): string | null =>
  useSettingsStore.getState().keys?.exa?.trim() || null;

const noKeyError =
  "No Exa key configured. Ask the user to add one in Settings, then retry.";

interface ExaSearchBody {
  query: string;
  numResults: number;
  contents: { highlights: true };
  includeDomains?: string[];
  category?: string;
  startPublishedDate?: string;
}

const postExa = async (url: string, key: string, body: unknown) => {
  try {
    const response = await nativeFetch(url, {
      method: "POST",
      headers: {
        "x-api-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        error: `Exa request failed: ${response.status} ${response.statusText}${
          detail ? ` — ${detail.slice(0, 200)}` : ""
        }`,
      } as const;
    }

    return { data: (await response.json()) as { results?: unknown[] } };
  } catch (error) {
    return {
      error: `Exa request failed: ${String(error).slice(0, 200)}`,
    } as const;
  }
};

const runSearch = async (
  input: ExaSearchInput & { startPublishedDate?: string },
  category?: string,
): Promise<ExaSearchOutput> => {
  const key = exaKey();
  if (!key) return { query: input.query, results: [], error: noKeyError };

  const body: ExaSearchBody = {
    query: input.query,
    numResults: input.numResults ?? DEFAULT_RESULTS,
    contents: { highlights: true },
  };
  if (input.includeDomains?.length) body.includeDomains = input.includeDomains;
  if (category) body.category = category;
  if (input.startPublishedDate) {
    body.startPublishedDate = input.startPublishedDate;
  }

  const { data, error } = await postExa(EXA_SEARCH_URL, key, body);
  if (error || !data)
    return { query: input.query, results: [], error: error ?? undefined };

  return { query: input.query, results: (data.results ?? []).map(normalize) };
};

const searchDescription =
  "Search the web and get ranked results with page excerpts. `query` is the " +
  "natural-language search string. Results carry a title, URL, and an excerpt; " +
  "call `fetch_page` on a URL when you need the full page text.";

const newsDescription =
  "Search recent news and get ranked articles with excerpts. `query` is the " +
  "search string; `startPublishedDate` (YYYY-MM-DD) limits recency. Use this " +
  "instead of `web_search` when the user asks for news or recent events.";

const fetchDescription =
  "Fetch and extract the readable content of one or more pages. `urls` is the " +
  "list of absolute URLs (max 10). `maxCharacters` caps the extracted text per " +
  "page (defaults to 8000).";

const notAvailable = (): string =>
  "Exa search is unavailable. Ask the user to add an Exa key in Settings.";

export const searchTools = (): ToolSet => ({
  [ExaTools.web]: tool({
    title: "Web search",
    description: searchDescription,
    inputSchema: exaSearchInputSchema,
    outputSchema: exaSearchOutputSchema,
    execute: async (input: ExaSearchInput) => {
      if (!exaKey())
        return { query: input.query, results: [], error: notAvailable() };
      return runSearch(input);
    },
  }),

  [ExaTools.news]: tool({
    title: "News search",
    description: newsDescription,
    inputSchema: exaNewsInputSchema,
    outputSchema: exaSearchOutputSchema,
    execute: async (input: ExaNewsInput) => {
      if (!exaKey())
        return { query: input.query, results: [], error: notAvailable() };
      return runSearch(input, "news");
    },
  }),

  [ExaTools.fetch]: tool({
    title: "Fetch URL",
    description: fetchDescription,
    inputSchema: exaFetchInputSchema,
    outputSchema: exaFetchOutputSchema,
    execute: async ({
      urls,
      maxCharacters,
    }: ExaFetchInput): Promise<ExaFetchOutput> => {
      const key = exaKey();
      if (!key) return { urls, results: [], error: noKeyError };

      const { data, error } = await postExa(EXA_CONTENTS_URL, key, {
        urls,
        text: { maxCharacters: maxCharacters ?? DEFAULT_MAX_CHARACTERS },
      });
      if (error || !data)
        return { urls, results: [], error: error ?? undefined };

      return { urls, results: (data.results ?? []).map(normalize) };
    },
  }),
});

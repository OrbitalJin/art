import { isRetrievable } from "./lifecycle";
import type { MemoryItem } from "./types";

export const CORE_TOKEN_BUDGET = 500;
export const RELEVANT_TOKEN_BUDGET = 400;

const RELEVANT_LIMIT = 8;
const RECENT_USE_WINDOW_MS = 60 * 60 * 1000;

export interface MemoryContext {
  text?: string;
  title?: string;
  recent?: string[];
  now?: number;
}

export interface MemorySelection {
  core: MemoryItem[];
  relevant: MemoryItem[];
  refs: string[];
  prompt: string;
  coreTokens: number;
  relevantTokens: number;
}

export const estimateTokens = (text: string): number =>
  Math.ceil(text.length / 4);

export const promptLine = (item: MemoryItem): string => {
  const markers = item.pinned ? "[pinned]" : "";
  const detail = item.detail ? ` ${item.detail}` : "";
  return `- [${item.id}][${item.kind}]${markers} ${item.statement}${detail}`;
};

export const promptPreview = (item: MemoryItem): string => promptLine(item);

const PROMPT_HEADER =
  "# MEMORY\nThings you know about the user. Use them only when relevant.\nNever recite this list unprompted.\n\n";

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

const tokenSet = (text: string): Set<string> =>
  new Set(normalize(text).split(" ").filter(Boolean));

const itemText = (item: MemoryItem): string =>
  [item.statement, item.detail ?? "", ...item.tags].join(" ");

/**
 * Local, explainable relevance. Lexical overlap gets items into contention;
 * subject/tag matches and the user's own boosts decide the order.
 */
export const scoreMemory = (item: MemoryItem, ctx: MemoryContext): number => {
  const now = ctx.now ?? Date.now();
  if (!isRetrievable(item, now)) return 0;

  const queryText = [ctx.text ?? "", ctx.title ?? "", ...(ctx.recent ?? [])].join(
    " ",
  );
  const query = tokenSet(queryText);
  const words = tokenSet(itemText(item));

  let score = 0;
  for (const word of words) if (query.has(word)) score += 2;

  let matched = score > 0;

  if (item.subject) {
    const subject = normalize(item.subject);
    const subjectTokens = tokenSet(item.subject);
    const subjectHit =
      normalize(queryText).includes(subject) ||
      [...subjectTokens].some((token) => query.has(token));
    if (subjectHit) {
      score += 6;
      matched = true;
    }
  }

  for (const tag of item.tags) {
    const tagTokens = tokenSet(tag);
    if ([...tagTokens].some((token) => query.has(token))) {
      score += 3;
      matched = true;
    }
  }

  // Importance and pinning order relevant items; they do not make an unrelated
  // item relevant. Core selection handles ambient pinned/important memory.
  if (!matched) return 0;

  score += (item.importance - 1) * 1;
  if (item.pinned) score += 4;

  if (item.kind === "event" && item.expiresAt !== undefined) {
    score += item.expiresAt > now ? 1.5 : 0;
  }

  if (
    item.lastUsedAt !== undefined &&
    now - item.lastUsedAt < RECENT_USE_WINDOW_MS
  ) {
    score -= 1.5;
  }

  return score;
};

const byCorePriority = (a: MemoryItem, b: MemoryItem): number =>
  Number(b.pinned) - Number(a.pinned) ||
  b.importance - a.importance ||
  b.updatedAt - a.updatedAt ||
  a.id.localeCompare(b.id);

interface Scored {
  item: MemoryItem;
  score: number;
}

const byRelevance = (a: Scored, b: Scored): number =>
  b.score - a.score ||
  Number(b.item.pinned) - Number(a.item.pinned) ||
  b.item.importance - a.item.importance ||
  b.item.updatedAt - a.item.updatedAt ||
  a.item.id.localeCompare(b.item.id);

const fitBudget = (items: MemoryItem[], budget: number): MemoryItem[] => {
  const kept: MemoryItem[] = [];
  let used = 0;
  for (const item of items) {
    const cost = estimateTokens(promptLine(item));
    if (used + cost > budget) continue;
    kept.push(item);
    used += cost;
  }
  return kept;
};

const tokenTotal = (items: MemoryItem[]): number =>
  items.reduce((total, item) => total + estimateTokens(promptLine(item)), 0);

export const formatMemoryPrompt = (
  core: MemoryItem[],
  relevant: MemoryItem[],
): string => {
  const lines = [...core, ...relevant].map(promptLine);
  if (lines.length === 0) return "";
  return `${PROMPT_HEADER}${lines.join("\n")}`;
};

export const selectMemory = (
  items: MemoryItem[],
  ctx: MemoryContext = {},
): MemorySelection => {
  const now = ctx.now ?? Date.now();
  const eligible = items.filter((item) => isRetrievable(item, now));

  const isCore = (item: MemoryItem): boolean =>
    item.pinned || (item.kind === "preference" && item.importance === 3);

  const core = fitBudget(eligible.filter(isCore).sort(byCorePriority), CORE_TOKEN_BUDGET);
  const coreIds = new Set(core.map((item) => item.id));

  const scored: Scored[] = eligible
    .filter((item) => !coreIds.has(item.id))
    .map((item) => ({ item, score: scoreMemory(item, ctx) }))
    .filter((entry) => entry.score > 0)
    .sort(byRelevance);

  const relevant = fitBudget(
    scored.slice(0, RELEVANT_LIMIT).map((entry) => entry.item),
    RELEVANT_TOKEN_BUDGET,
  );

  return {
    core,
    relevant,
    refs: relevant.map((item) => item.id),
    prompt: formatMemoryPrompt(core, relevant),
    coreTokens: tokenTotal(core),
    relevantTokens: tokenTotal(relevant),
  };
};

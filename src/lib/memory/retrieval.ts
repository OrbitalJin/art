import { isRetrievable } from "./lifecycle";
import { matchShard } from "./match";
import type { Shard } from "./types";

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

export interface ShardSelection {
  core: Shard[];
  relevant: Shard[];
  refs: string[];
  prompt: string;
  coreTokens: number;
  relevantTokens: number;
}

export const estimateTokens = (text: string): number =>
  Math.ceil(text.length / 4);

export const promptLine = (item: Shard): string => {
  const markers = item.pinned ? "[pinned]" : "";
  const detail = item.detail ? ` ${item.detail}` : "";
  return `- [${item.id}][${item.kind}]${markers} ${item.statement}${detail}`;
};

export const promptPreview = (item: Shard): string => promptLine(item);

const PROMPT_HEADER =
  "# MEMORY\nThings you know about the user. Use them only when relevant.\nNever recite this list unprompted.\n\n";

/**
 * Local, explainable relevance. The shared matcher gets items into contention;
 * importance, pinning, event recency, and recent-use penalty decide the order.
 */
export const scoreMemory = (item: Shard, ctx: MemoryContext): number => {
  const now = ctx.now ?? Date.now();
  if (!isRetrievable(item, now)) return 0;

  const queryText = [ctx.text ?? "", ctx.title ?? "", ...(ctx.recent ?? [])].join(
    " ",
  );
  const match = matchShard(item, queryText);

  // Importance and pinning order relevant items; they do not make an unrelated
  // item relevant. Core selection handles ambient pinned/important memory.
  if (!match.matched) return 0;

  let score = match.score;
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

const byCorePriority = (a: Shard, b: Shard): number =>
  Number(b.pinned) - Number(a.pinned) ||
  b.importance - a.importance ||
  b.updatedAt - a.updatedAt ||
  a.id.localeCompare(b.id);

interface Scored {
  item: Shard;
  score: number;
}

const byRelevance = (a: Scored, b: Scored): number =>
  b.score - a.score ||
  Number(b.item.pinned) - Number(a.item.pinned) ||
  b.item.importance - a.item.importance ||
  b.item.updatedAt - a.item.updatedAt ||
  a.item.id.localeCompare(b.item.id);

const fitBudget = (items: Shard[], budget: number): Shard[] => {
  const kept: Shard[] = [];
  let used = 0;
  for (const item of items) {
    const cost = estimateTokens(promptLine(item));
    if (used + cost > budget) continue;
    kept.push(item);
    used += cost;
  }
  return kept;
};

const tokenTotal = (items: Shard[]): number =>
  items.reduce((total, item) => total + estimateTokens(promptLine(item)), 0);

export const formatMemoryPrompt = (
  core: Shard[],
  relevant: Shard[],
): string => {
  const lines = [...core, ...relevant].map(promptLine);
  if (lines.length === 0) return "";
  return `${PROMPT_HEADER}${lines.join("\n")}`;
};

export const selectMemory = (
  items: Shard[],
  ctx: MemoryContext = {},
): ShardSelection => {
  const now = ctx.now ?? Date.now();
  const eligible = items.filter((item) => isRetrievable(item, now));

  const isCore = (item: Shard): boolean =>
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

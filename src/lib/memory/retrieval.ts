import { isRetrievable } from "./lifecycle";
import { matchShard } from "./match";
import type { Shard, ShardKind } from "./types";

const DEFAULT_LIMIT = 10;
const RECENT_USE_WINDOW_MS = 60 * 60 * 1000;

export interface MemorySearchOptions {
  query?: string;
  kind?: ShardKind;
  limit?: number;
  now?: number;
}

/**
 * Local, explainable relevance for recall tools. The shared matcher gets
 * shards into contention; importance, pinning, event recency, and a recent-use
 * penalty decide the order.
 */
export const scoreMemory = (
  item: Shard,
  query: string,
  now = Date.now(),
): number => {
  if (!isRetrievable(item, now)) return 0;

  const match = matchShard(item, query);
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

/**
 * The single recall search/ranking path. Only active, non-expired shards are
 * eligible; the optional query and kind narrow the set, and `limit` caps the
 * result so one lookup cannot dump the notebook into context.
 */
export const searchMemory = (
  items: Shard[],
  options: MemorySearchOptions = {},
): Shard[] => {
  const now = options.now ?? Date.now();
  const query = options.query ?? "";
  const limit = options.limit ?? DEFAULT_LIMIT;

  return items
    .filter((item) => isRetrievable(item, now))
    .filter((item) => options.kind === undefined || item.kind === options.kind)
    .filter((item) => matchShard(item, query).matched)
    .map((item) => ({ item, score: scoreMemory(item, query, now) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.item.pinned) - Number(a.item.pinned) ||
        b.item.importance - a.item.importance ||
        b.item.updatedAt - a.item.updatedAt ||
        a.item.id.localeCompare(b.item.id),
    )
    .slice(0, limit)
    .map((entry) => entry.item);
};

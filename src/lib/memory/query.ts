import type { MemoryItem, MemoryKind, MemorySource } from "./types";

/** The filter row on the Memory page. `pending` is a status, the rest are kinds. */
export type MemoryFilter = "all" | MemoryKind | "pending";

export interface MemoryFilterOptions {
  query?: string;
  filter?: MemoryFilter;
}

export interface MemoryCounts {
  all: number;
  fact: number;
  preference: number;
  person: number;
  project: number;
  event: number;
  rule: number;
  pending: number;
}

/** Superseded and archived items stay out of the library list. */
const inLibrary = (item: MemoryItem): boolean =>
  item.status === "active" || item.status === "pending";

const normalize = (text: string): string => text.trim().toLowerCase();

const haystack = (item: MemoryItem): string =>
  normalize(
    [item.statement, item.detail ?? "", item.subject ?? "", ...item.tags].join(" "),
  );

const matchesFilter = (item: MemoryItem, filter: MemoryFilter): boolean => {
  if (filter === "all") return true;
  if (filter === "pending") return item.status === "pending";
  return item.kind === filter;
};

const matchesQuery = (item: MemoryItem, query: string): boolean => {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = haystack(item);
  return words.every((word) => text.includes(word));
};

/**
 * Search and kind/status filtering for the library list. Pinned items lead,
 * then the most recently updated, so the list reads like a working notebook.
 */
export const filterMemories = (
  items: MemoryItem[],
  options: MemoryFilterOptions = {},
): MemoryItem[] => {
  const filter = options.filter ?? "all";
  const query = options.query ?? "";
  return items
    .filter(
      (item) =>
        inLibrary(item) &&
        matchesFilter(item, filter) &&
        matchesQuery(item, query),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
    );
};

export const memoryCounts = (items: MemoryItem[]): MemoryCounts => {
  const visible = items.filter(inLibrary);
  const ofKind = (kind: MemoryKind): number =>
    visible.filter((item) => item.kind === kind).length;
  return {
    all: visible.length,
    fact: ofKind("fact"),
    preference: ofKind("preference"),
    person: ofKind("person"),
    project: ofKind("project"),
    event: ofKind("event"),
    rule: ofKind("rule"),
    pending: visible.filter((item) => item.status === "pending").length,
  };
};

const sharedTags = (a: MemoryItem, b: MemoryItem): number => {
  const tags = new Set(a.tags.map(normalize));
  return b.tags.filter((tag) => tags.has(normalize(tag))).length;
};

/**
 * Items the inspector can point at as neighbours: same subject, shared tags,
 * then same kind. Only active items are related; pending is not in play yet.
 */
export const relatedMemories = (
  items: MemoryItem[],
  target: MemoryItem,
  limit = 4,
): MemoryItem[] => {
  const subject = target.subject ? normalize(target.subject) : "";
  return items
    .filter(
      (item) =>
        item.id !== target.id &&
        item.status === "active" &&
        ((subject !== "" && item.subject !== undefined && normalize(item.subject) === subject) ||
          sharedTags(target, item) > 0 ||
          item.kind === target.kind),
    )
    .map((item) => {
      let score = 0;
      if (subject !== "" && item.subject !== undefined && normalize(item.subject) === subject) {
        score += 3;
      }
      score += sharedTags(target, item) * 2;
      if (item.kind === target.kind) score += 1;
      return { item, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.item.pinned) - Number(a.item.pinned) ||
        b.item.updatedAt - a.item.updatedAt,
    )
    .slice(0, limit)
    .map((entry) => entry.item);
};

export const sourceLabel = (item: { source?: MemorySource }): string => {
  if (item.source?.journalId) return "Journal entry";
  if (item.source?.sessionId) return "Chat session";
  if (item.source?.manual) return "Added manually";
  return "No source";
};

/** Where the inspector's source link should go, if the source has a page. */
export const sourceHref = (item: MemoryItem): string | null => {
  if (item.source?.sessionId) return `/session/${item.source.sessionId}`;
  if (item.source?.journalId) return `/journal/${item.source.journalId}`;
  return null;
};

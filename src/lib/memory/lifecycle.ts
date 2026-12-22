import { isSecretLike, isSensitive, rejectReason } from "./filters";
import { makeShard, parseShardPatch } from "./schema";
import type {
  ShardDraft,
  Shard,
  MemoryMode,
  ShardPatch,
  ShardStatus,
} from "./types";

export const EVENT_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

const CHANGE_MARKERS =
  /\b(?:now|no longer|moved|moves|moving|switched|switches|changed|changes|not anymore|instead|anymore)\b/i;

/**
 * Conservative shared slots. Auto-supersede needs either the same explicit
 * subject, or the same slot (home, work, study, partner, name) plus a change
 * marker. A bare "changed" must not replace an unrelated fact.
 */
const SLOTS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  {
    name: "location",
    pattern:
      /\b(?:live|lives|living|moved|moves|moving|city|town|country|home|address|reside|resides|located|based)\b/i,
  },
  {
    name: "work",
    pattern:
      /\b(?:work|works|working|worked|job|jobs|employer|employed|company|role|career)\b/i,
  },
  {
    name: "study",
    pattern:
      /\b(?:study|studies|studying|school|university|college|degree|major|student)\b/i,
  },
  {
    name: "relationship",
    pattern:
      /\b(?:partner|wife|husband|spouse|girlfriend|boyfriend|married|marriage|dating|divorced|engaged|relationship)\b/i,
  },
  {
    name: "name",
    pattern: /\b(?:name|named|called)\b/i,
  },
];

/** The first slot both statements share, or null when they share none. */
const sharedSlot = (a: string, b: string): string | null => {
  for (const slot of SLOTS) {
    if (slot.pattern.test(a) && slot.pattern.test(b)) return slot.name;
  }
  return null;
};

export interface LifecycleContext {
  mode: MemoryMode;
  now: number;
  sensitive?: boolean;
  id?: string;
}

export type SaveOutcome = "created" | "updated" | "superseded";

export type SaveResult =
  | {
      ok: true;
      items: Shard[];
      item: Shard;
      outcome: SaveOutcome;
      previous: Shard | null;
      status: ShardStatus;
    }
  | { ok: false; items: Shard[]; error: string };

/** Lowercase, strip punctuation, and collapse whitespace for comparisons. */
export const normalizeStatement = (statement: string): string =>
  statement
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

const tokens = (statement: string): Set<string> =>
  new Set(normalizeStatement(statement).split(" ").filter(Boolean));

const jaccard = (a: Set<string>, b: Set<string>): number => {
  if (a.size === 0 && b.size === 0) return 1;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

const normalizedSubject = (item: { subject?: string }): string =>
  item.subject ? normalizeStatement(item.subject) : "";

/** "M-01" style ids, padded to at least two digits. */
export const nextShardId = (items: Shard[]): string => {
  let highest = 0;
  for (const item of items) {
    const match = /^M-(\d+)$/.exec(item.id);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `M-${String(highest + 1).padStart(2, "0")}`;
};

const secretIn = (statement: string, detail?: string): boolean =>
  isSecretLike(statement) || (detail ? isSecretLike(detail) : false);

const withStatus = (
  items: Shard[],
  id: string,
  status: ShardStatus,
  now: number,
): Shard[] =>
  items.map((item) =>
    item.id === id ? { ...item, status, updatedAt: now } : item,
  );

/**
 * Whether two items share an explicit subject. An absent subject on both sides
 * is *not* a match: without a subject, every item of a kind would look like the
 * same thing, and a single "now" could supersede an unrelated fact.
 */
const sameExplicitSubject = (a: Shard, b: ShardDraft): boolean => {
  const left = normalizedSubject(a);
  const right = normalizedSubject(b);
  return right !== "" && left === right;
};

/** Dedupe is deliberately looser: both absent still means "same space". */
const sameSubject = (a: Shard, b: ShardDraft): boolean =>
  normalizedSubject(a) === normalizedSubject(b);

const findSupersedeTarget = (
  items: Shard[],
  draft: ShardDraft,
): Shard | null => {
  if (draft.supersedes) {
    return (
      items.find(
        (item) =>
          item.id === draft.supersedes &&
          item.status !== "superseded" &&
          item.status !== "archived",
      ) ?? null
    );
  }

  const change = CHANGE_MARKERS.test(draft.statement);
  return (
    items.find(
      (item) =>
        item.status === "active" &&
        item.kind === draft.kind &&
        (sameExplicitSubject(item, draft) ||
          (change && sharedSlot(item.statement, draft.statement) !== null)),
    ) ?? null
  );
};

const findNearDuplicate = (
  items: Shard[],
  draft: ShardDraft,
): Shard | null => {
  const draftTokens = tokens(draft.statement);
  return (
    items.find(
      (item) =>
        (item.status === "active" || item.status === "pending") &&
        item.kind === draft.kind &&
        sameSubject(item, draft) &&
        jaccard(tokens(item.statement), draftTokens) >= 0.7,
    ) ?? null
  );
};

const updatedFromDuplicate = (
  existing: Shard,
  draft: ShardDraft,
  now: number,
): Shard => ({
  ...existing,
  statement: draft.statement.trim(),
  detail: draft.detail ?? existing.detail,
  tags: draft.tags ?? existing.tags,
  subject: draft.subject ?? existing.subject,
  importance: draft.importance ?? existing.importance,
  expiresAt: draft.expiresAt ?? existing.expiresAt,
  evidence: draft.evidence ?? existing.evidence,
  source: draft.source ?? existing.source,
  updatedAt: now,
});

const captureStatus = (
  draft: ShardDraft,
  ctx: LifecycleContext,
): ShardStatus => {
  const quotes = (draft.evidence ?? [])
    .map((entry) => entry.quote ?? "")
    .join(" ");
  if (
    ctx.sensitive ||
    isSensitive(`${draft.statement} ${draft.detail ?? ""} ${quotes}`, draft.tags)
  ) {
    return "pending";
  }
  return ctx.mode === "ask" ? "pending" : "active";
};

/**
 * Saves a stated memory. Dedupe and supersede run before insert so the memory
 * stays a set of current statements rather than an append-only log.
 */
export const saveShard = (
  items: Shard[],
  draft: ShardDraft,
  ctx: LifecycleContext,
): SaveResult => {
  const rejection = rejectReason(draft);
  if (rejection) return { ok: false, items, error: rejection };
  if (!draft.statement.trim()) {
    return { ok: false, items, error: "A shard needs a statement." };
  }

  const status = captureStatus(draft, ctx);
  const target = findSupersedeTarget(items, draft);
  // Explicit supersession wins over dedupe; otherwise a restatement is an
  // in-place update, not a contradiction.
  const duplicate = target ? null : findNearDuplicate(items, draft);

  if (target) {
    const item = makeShard(draft, {
      id: ctx.id ?? nextShardId(items),
      now: ctx.now,
      status,
      supersedes: target.id,
    });
    // A pending replacement waits for review: it names the target, but the old
    // active wording stays retrievable until the user keeps the new one.
    const itemsAfter =
      status === "active"
        ? [...withStatus(items, target.id, "superseded", ctx.now), item]
        : [...items, item];
    return {
      ok: true,
      items: itemsAfter,
      item,
      outcome: "superseded",
      previous: target,
      status,
    };
  }

  if (duplicate) {
    const updated = updatedFromDuplicate(duplicate, draft, ctx.now);
    // A sensitive or ask-mode capture must never inherit an active status just
    // because it matched an existing active wording.
    if (status === "pending") {
      updated.status = "pending";
      updated.confirmedAt = undefined;
    }
    return {
      ok: true,
      items: items.map((item) => (item.id === duplicate.id ? updated : item)),
      item: updated,
      outcome: "updated",
      previous: duplicate,
      status: updated.status,
    };
  }

  const item = makeShard(draft, {
    id: ctx.id ?? nextShardId(items),
    now: ctx.now,
    status,
  });
  return {
    ok: true,
    items: [...items, item],
    item,
    outcome: "created",
    previous: null,
    status,
  };
};

const applyPatch = (
  item: Shard,
  patch: ShardPatch,
  now: number,
): Shard => {
  const next: Shard = { ...item };
  if (patch.statement !== undefined) next.statement = patch.statement.trim();
  if (patch.detail !== undefined) {
    next.detail = patch.detail === null ? undefined : patch.detail;
  }
  if (patch.kind !== undefined) next.kind = patch.kind;
  if (patch.tags !== undefined) next.tags = patch.tags;
  if (patch.subject !== undefined) {
    next.subject = patch.subject === null ? undefined : patch.subject;
  }
  if (patch.importance !== undefined) next.importance = patch.importance;
  if (patch.expiresAt !== undefined) {
    next.expiresAt = patch.expiresAt === null ? undefined : patch.expiresAt;
  }
  if (patch.pinned !== undefined) next.pinned = patch.pinned;
  if (patch.evidence !== undefined) {
    next.evidence =
      patch.evidence === null || patch.evidence.length === 0
        ? undefined
        : patch.evidence;
  }
  next.updatedAt = now;
  return next;
};

export const updateShard = (
  items: Shard[],
  id: string,
  patch: ShardPatch,
  now: number,
): SaveResult => {
  const existing = items.find((item) => item.id === id);
  if (!existing) {
    return { ok: false, items, error: "That shard no longer exists." };
  }

  let parsed: ShardPatch;
  try {
    parsed = parseShardPatch(patch);
  } catch {
    return { ok: false, items, error: "That shard change is not valid." };
  }

  if (parsed.statement !== undefined && !parsed.statement.trim()) {
    return { ok: false, items, error: "A shard needs a statement." };
  }
  const quotes = (parsed.evidence ?? existing.evidence ?? [])
    .map((entry) => entry.quote ?? "")
    .join("\n");
  const nextDetail =
    parsed.detail === null ? undefined : (parsed.detail ?? existing.detail);
  if (
    secretIn(parsed.statement ?? existing.statement, nextDetail) ||
    isSecretLike(quotes)
  ) {
    return {
      ok: false,
      items,
      error: "This looks like a secret or credential, so it was not saved.",
    };
  }

  const updated = applyPatch(existing, parsed, now);
  return {
    ok: true,
    items: items.map((item) => (item.id === id ? updated : item)),
    item: updated,
    outcome: "updated",
    previous: existing,
    status: updated.status,
  };
};

export const forgetShard = (items: Shard[], id: string): Shard[] =>
  items.filter((item) => item.id !== id);

export const promoteShard = (
  items: Shard[],
  id: string,
  patch: ShardPatch | undefined,
  now: number,
): Shard[] => {
  const result = updateShard(items, id, patch ?? {}, now);
  if (!result.ok) return items;
  const promoted = result.items.find((item) => item.id === id);
  if (!promoted) return result.items;

  const targetId = promoted.supersedes;
  return result.items.map((item) => {
    if (item.id === id) {
      return { ...item, status: "active", confirmedAt: now, updatedAt: now };
    }
    if (
      targetId !== undefined &&
      item.id === targetId &&
      (item.status === "active" || item.status === "pending")
    ) {
      return { ...item, status: "superseded", updatedAt: now };
    }
    return item;
  });
};

export const dismissShard = (
  items: Shard[],
  id: string,
  now: number,
  reason?: string,
): Shard[] =>
  items.map((item) =>
    item.id === id
      ? {
          ...item,
          status: "archived",
          updatedAt: now,
          ...(reason ? { dismissedReason: reason } : {}),
        }
      : item,
  );

export const expireShards = (items: Shard[], now: number): Shard[] => {
  let changed = false;
  const next = items.map((item) => {
    if (
      item.kind === "event" &&
      item.expiresAt !== undefined &&
      (item.status === "active" || item.status === "pending") &&
      now >= item.expiresAt + EVENT_GRACE_MS
    ) {
      changed = true;
      return { ...item, status: "archived" as const };
    }
    return item;
  });
  // Same array when nothing expired, so a hydration sweep never schedules an
  // empty write over the memory.
  return changed ? next : items;
};

export const isRetrievable = (item: Shard, now: number): boolean => {
  if (item.status !== "active") return false;
  if (
    item.kind === "event" &&
    item.expiresAt !== undefined &&
    now >= item.expiresAt + EVENT_GRACE_MS
  ) {
    return false;
  }
  return true;
};

export const markUsed = (
  items: Shard[],
  ids: string[],
  now: number,
): Shard[] => {
  const used = new Set(ids);
  return items.map((item) =>
    used.has(item.id)
      ? { ...item, useCount: item.useCount + 1, lastUsedAt: now }
      : item,
  );
};

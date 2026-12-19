import { describe, expect, test } from "bun:test";
import {
  makeMemoryItem,
  memoryDraftSchema,
  memoryFileSchema,
  memoryItemSchema,
  memoryPatchSchema,
  parseMemoryDraft,
  parseMemoryItem,
  parseMemoryPatch,
} from "./schema";
import {
  MEMORY_KINDS,
  MEMORY_STATUSES,
  type MemoryDraft,
  type MemoryItem,
} from "./types";

const baseItem = (overrides: Partial<MemoryItem> = {}): MemoryItem => ({
  id: "M-01",
  kind: "fact",
  statement: "Lives in Kyoto.",
  tags: [],
  status: "active",
  origin: "stated",
  confidence: 1,
  importance: 2,
  pinned: false,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  useCount: 0,
  ...overrides,
});

const baseDraft = (overrides: Partial<MemoryDraft> = {}): MemoryDraft => ({
  kind: "fact",
  statement: "Lives in Kyoto.",
  ...overrides,
});

describe("memoryItemSchema", () => {
  test("accepts every kind and status", () => {
    for (const kind of MEMORY_KINDS) {
      for (const status of MEMORY_STATUSES) {
        expect(memoryItemSchema.safeParse(baseItem({ kind, status })).success).toBe(
          true,
        );
      }
    }
  });

  test("v1 items are stated with full confidence", () => {
    const item = parseMemoryItem(baseItem());
    expect(item.origin).toBe("stated");
    expect(item.confidence).toBe(1);
  });

  test("accepts forward-compatible fields", () => {
    const item = baseItem({
      evidence: [{ quote: "I live in Kyoto", messageId: "msg-1" }],
      confirmedAt: 1_700_000_100_000,
      dismissedReason: "Dismissed in review",
    });
    const parsed = parseMemoryItem(item);
    expect(parsed.confirmedAt).toBe(1_700_000_100_000);
    expect(parsed.dismissedReason).toBe("Dismissed in review");
  });

  test("rejects an unknown kind", () => {
    const result = memoryItemSchema.safeParse({
      ...baseItem(),
      kind: "belief",
    });
    expect(result.success).toBe(false);
  });

  test("rejects an empty or whitespace statement", () => {
    expect(memoryItemSchema.safeParse(baseItem({ statement: "" })).success).toBe(
      false,
    );
    expect(
      memoryItemSchema.safeParse(baseItem({ statement: "   " })).success,
    ).toBe(false);
  });

  test("rejects malformed source", () => {
    expect(
      memoryItemSchema.safeParse({
        ...baseItem(),
        source: { sessionId: 42 },
      }).success,
    ).toBe(false);
    expect(
      memoryItemSchema.safeParse({
        ...baseItem(),
        source: { browser: "x" },
      }).success,
    ).toBe(false);
  });

  test("rejects invalid confidence, importance, and dates", () => {
    expect(
      memoryItemSchema.safeParse(baseItem({ confidence: 2 })).success,
    ).toBe(false);
    expect(
      memoryItemSchema.safeParse({ ...baseItem(), importance: 4 }).success,
    ).toBe(false);
    expect(
      memoryItemSchema.safeParse({ ...baseItem(), createdAt: -1 }).success,
    ).toBe(false);
    expect(
      memoryItemSchema.safeParse({ ...baseItem(), updatedAt: Number.NaN })
        .success,
    ).toBe(false);
  });

  test("trims the statement", () => {
    expect(parseMemoryItem(baseItem({ statement: "  Likes tea.  " })).statement).toBe(
      "Likes tea.",
    );
  });
});

describe("memoryDraftSchema", () => {
  test("accepts a minimal draft and applies defaults", () => {
    const draft = parseMemoryDraft(baseDraft());
    expect(draft.kind).toBe("fact");
    expect(draft.statement).toBe("Lives in Kyoto.");
  });

  test("rejects empty statements and invalid importance", () => {
    expect(memoryDraftSchema.safeParse(baseDraft({ statement: " " })).success).toBe(
      false,
    );
    expect(
      memoryDraftSchema.safeParse({ ...baseDraft(), importance: 0 }).success,
    ).toBe(false);
  });

  test("rejects malformed expiry", () => {
    expect(
      memoryDraftSchema.safeParse({ ...baseDraft(), expiresAt: Number.NaN })
        .success,
    ).toBe(false);
  });
});

describe("memoryPatchSchema", () => {
  test("accepts null to clear optional fields", () => {
    const patch = parseMemoryPatch({ detail: null, subject: null, expiresAt: null });
    expect(patch.detail).toBeNull();
  });

  test("rejects an empty statement", () => {
    expect(memoryPatchSchema.safeParse({ statement: "" }).success).toBe(false);
  });
});

describe("makeMemoryItem", () => {
  test("fills v1 defaults and context", () => {
    const item = makeMemoryItem(baseDraft({ tags: ["home"], importance: 3 }), {
      id: "M-04",
      now: 1_700_000_000_000,
      status: "active",
      source: { sessionId: "s1" },
    });
    expect(item).toMatchObject({
      id: "M-04",
      kind: "fact",
      statement: "Lives in Kyoto.",
      tags: ["home"],
      importance: 3,
      status: "active",
      origin: "stated",
      confidence: 1,
      pinned: false,
      useCount: 0,
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      source: { sessionId: "s1" },
    });
  });
});

describe("memoryFileSchema", () => {
  test("accepts the versioned export shape", () => {
    expect(
      memoryFileSchema.safeParse({ version: 1, items: [baseItem()] }).success,
    ).toBe(true);
  });

  test("rejects an unknown version", () => {
    expect(
      memoryFileSchema.safeParse({ version: 2, items: [] }).success,
    ).toBe(false);
  });
});

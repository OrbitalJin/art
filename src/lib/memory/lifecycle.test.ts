import { describe, expect, test } from "bun:test";
import {
  EVENT_GRACE_MS,
  dismissMemory,
  expireMemories,
  forgetMemory,
  isRetrievable,
  markUsed,
  nextMemoryId,
  normalizeStatement,
  promoteMemory,
  saveMemory,
  updateMemory,
  type LifecycleContext,
  type SaveResult,
} from "./lifecycle";
import type { MemoryDraft, MemoryItem } from "./types";

const NOW = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const ctx = (overrides: Partial<LifecycleContext> = {}): LifecycleContext => ({
  mode: "auto",
  now: NOW,
  ...overrides,
});

const draft = (overrides: Partial<MemoryDraft> = {}): MemoryDraft => ({
  kind: "fact",
  statement: "Lives in Kyoto.",
  ...overrides,
});

const ok = (result: SaveResult) => {
  if (!result.ok) throw new Error(result.error);
  return result;
};

const item = (overrides: Partial<MemoryItem> = {}): MemoryItem => ({
  id: "M-01",
  kind: "fact",
  statement: "Lives in Kyoto.",
  tags: [],
  status: "active",
  origin: "stated",
  confidence: 1,
  importance: 2,
  pinned: false,
  createdAt: NOW - DAY,
  updatedAt: NOW - DAY,
  useCount: 0,
  ...overrides,
});

const byId = (items: MemoryItem[], id: string): MemoryItem => {
  const found = items.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
};

describe("normalizeStatement / nextMemoryId", () => {
  test("normalizes case, whitespace, and trailing punctuation", () => {
    expect(normalizeStatement("  Lives   in KYOTO. ")).toBe("lives in kyoto");
  });

  test("starts ids at M-01 and increments the highest", () => {
    expect(nextMemoryId([])).toBe("M-01");
    expect(nextMemoryId([item({ id: "M-01" }), item({ id: "M-04" })])).toBe(
      "M-05",
    );
  });
});

describe("saveMemory", () => {
  test("saves a stated fact as active with source and timestamps", () => {
    const result = ok(
      saveMemory([], draft({ source: { sessionId: "s1", messageId: "m1" } }), ctx()),
    );
    expect(result.outcome).toBe("created");
    expect(result.status).toBe("active");
    expect(result.item).toMatchObject({
      id: "M-01",
      kind: "fact",
      statement: "Lives in Kyoto.",
      status: "active",
      origin: "stated",
      confidence: 1,
      source: { sessionId: "s1", messageId: "m1" },
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(result.items).toHaveLength(1);
    expect(result.previous).toBeNull();
  });

  test("saves as pending in ask mode", () => {
    const result = ok(saveMemory([], draft(), ctx({ mode: "ask" })));
    expect(result.status).toBe("pending");
    expect(result.item.status).toBe("pending");
  });

  test("saves a sensitive fact as pending even in auto", () => {
    const result = ok(
      saveMemory([], draft({ statement: "Was diagnosed with diabetes." }), ctx()),
    );
    expect(result.item.status).toBe("pending");
  });

  test("honours an explicit sensitive flag", () => {
    const result = ok(saveMemory([], draft(), ctx({ sensitive: true })));
    expect(result.item.status).toBe("pending");
  });

  test("rejects a secret without changing items", () => {
    const existing = [item()];
    const result = saveMemory(
      existing,
      draft({ statement: "My key is sk-abcdefghijklmnopqrstuvwx" }),
      ctx(),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.toLowerCase()).toContain("secret");
    expect(result.items).toBe(existing);
    expect(result.items).toHaveLength(1);
  });

  test("updates a near-duplicate instead of adding one", () => {
    const existing = [item({ statement: "Lives in Kyoto." })];
    const result = ok(
      saveMemory(existing, draft({ statement: "lives in kyoto" }), ctx()),
    );
    expect(result.outcome).toBe("updated");
    expect(result.items).toHaveLength(1);
    expect(result.item.id).toBe("M-01");
    expect(result.item.updatedAt).toBe(NOW);
    expect(result.items[0].useCount).toBe(0);
  });

  test("does not dedupe across different kinds", () => {
    const existing = [item({ kind: "preference" })];
    const result = ok(saveMemory(existing, draft({ kind: "fact" }), ctx()));
    expect(result.items).toHaveLength(2);
  });

  test("does not supersede an unrelated item just because both lack a subject", () => {
    const existing = [
      item({ id: "M-01", statement: "Works at a bank.", kind: "fact" }),
    ];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Changed to a new coffee order.", kind: "fact" }),
        ctx(),
      ),
    );

    expect(result.outcome).toBe("created");
    expect(byId(result.items, "M-01").status).toBe("active");
    expect(result.items).toHaveLength(2);
  });

  test("does not supersede when only the draft has a subject", () => {
    const existing = [item({ id: "M-01", statement: "Works at a bank." })];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Changed to a new coffee order.", subject: "coffee" }),
        ctx(),
      ),
    );

    expect(result.outcome).toBe("created");
    expect(byId(result.items, "M-01").status).toBe("active");
  });

  test("a pending near-duplicate never stays active", () => {
    const existing = [
      item({ id: "M-01", statement: "Was diagnosed with diabetes." }),
    ];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Was diagnosed with diabetes" }),
        ctx(),
      ),
    );

    expect(result.outcome).toBe("updated");
    expect(result.status).toBe("pending");
    expect(result.item.status).toBe("pending");
    expect(result.items).toHaveLength(1);
    expect(byId(result.items, "M-01").status).toBe("pending");
    expect(isRetrievable(byId(result.items, "M-01"), NOW)).toBe(false);
  });

  test("supersedes a contradiction and links the replacement", () => {
    const existing = [
      item({
        id: "M-01",
        statement: "Lives in Tokyo.",
        subject: "home city",
      }),
    ];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Moved to Kyoto now.", subject: "home city" }),
        ctx(),
      ),
    );
    expect(result.outcome).toBe("superseded");
    expect(result.status).toBe("active");
    expect(result.item.supersedes).toBe("M-01");
    expect(byId(result.items, "M-01").status).toBe("superseded");
    expect(byId(result.items, "M-01").statement).toBe("Lives in Tokyo.");
    expect(result.item.id).toBe("M-02");
    expect(result.previous?.id).toBe("M-01");
  });

  test("supersedes an explicit target", () => {
    const existing = [
      item({ id: "M-01", statement: "Lives in Tokyo." }),
      item({ id: "M-02", statement: "Works at a bank.", kind: "fact" }),
    ];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Lives in Osaka.", supersedes: "M-02" }),
        ctx(),
      ),
    );
    expect(result.outcome).toBe("superseded");
    expect(byId(result.items, "M-02").status).toBe("superseded");
    expect(result.item.supersedes).toBe("M-02");
  });

  test("a pending contradiction links the target but leaves it active", () => {
    const existing = [
      item({ id: "M-01", statement: "Lives in Tokyo.", subject: "home city" }),
    ];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Moved to Kyoto.", subject: "home city" }),
        ctx({ mode: "ask" }),
      ),
    );
    expect(result.item.status).toBe("pending");
    expect(result.item.supersedes).toBe("M-01");
    expect(byId(result.items, "M-01").status).toBe("active");
  });

  test("a sensitive contradiction is pending and links the target", () => {
    const existing = [item({ id: "M-01", statement: "Lives in Tokyo." })];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Moved to Kyoto after the surgery." }),
        ctx(),
      ),
    );
    expect(result.item.status).toBe("pending");
    expect(result.item.supersedes).toBe("M-01");
    expect(byId(result.items, "M-01").status).toBe("active");
  });

  test("a same-slot move supersedes the old home without a subject", () => {
    const existing = [item({ id: "M-01", statement: "Lives in Tokyo." })];
    const result = ok(
      saveMemory(existing, draft({ statement: "I moved to Kyoto." }), ctx()),
    );

    expect(result.outcome).toBe("superseded");
    expect(result.item.supersedes).toBe("M-01");
    expect(byId(result.items, "M-01").status).toBe("superseded");
    expect(byId(result.items, "M-01").statement).toBe("Lives in Tokyo.");
  });

  test("a different slot with a change marker does not supersede", () => {
    const existing = [item({ id: "M-01", statement: "Works at a bank." })];
    const result = ok(
      saveMemory(
        existing,
        draft({ statement: "Changed to a new coffee order." }),
        ctx(),
      ),
    );

    expect(result.outcome).toBe("created");
    expect(byId(result.items, "M-01").status).toBe("active");
  });

  test("rejects an empty statement", () => {
    const result = saveMemory([], draft({ statement: "  " }), ctx());
    expect(result.ok).toBe(false);
  });
});

describe("updateMemory", () => {
  test("preserves id, source, and createdAt", () => {
    const existing = [
      item({ source: { sessionId: "s1" }, createdAt: NOW - DAY }),
    ];
    const result = ok(updateMemory(existing, "M-01", { statement: "Lives in Osaka." }, NOW));
    expect(result.outcome).toBe("updated");
    expect(result.item).toMatchObject({
      id: "M-01",
      statement: "Lives in Osaka.",
      source: { sessionId: "s1" },
      createdAt: NOW - DAY,
      updatedAt: NOW,
    });
    expect(result.previous?.statement).toBe("Lives in Kyoto.");
  });

  test("clears optional fields with null", () => {
    const existing = [item({ detail: "Old detail", subject: "home" })];
    const result = ok(
      updateMemory(existing, "M-01", { detail: null, subject: null }, NOW),
    );
    expect(result.item.detail).toBeUndefined();
    expect(result.item.subject).toBeUndefined();
  });

  test("rejects an empty statement", () => {
    const result = updateMemory([item()], "M-01", { statement: "  " }, NOW);
    expect(result.ok).toBe(false);
  });

  test("rejects a secret statement", () => {
    const result = updateMemory(
      [item()],
      "M-01",
      { statement: "password=hunter2" },
      NOW,
    );
    expect(result.ok).toBe(false);
  });

  test("reports a missing id", () => {
    const result = updateMemory([item()], "M-99", { statement: "New." }, NOW);
    expect(result.ok).toBe(false);
  });

  test("toggles pinned", () => {
    const result = ok(updateMemory([item()], "M-01", { pinned: true }, NOW));
    expect(result.item.pinned).toBe(true);
  });
});

describe("forgetMemory", () => {
  test("removes the item and leaves others", () => {
    const items = [item({ id: "M-01" }), item({ id: "M-02" })];
    const next = forgetMemory(items, "M-01");
    expect(next.map((entry) => entry.id)).toEqual(["M-02"]);
    expect(items).toHaveLength(2);
  });
});

describe("pending review", () => {
  test("promote makes a pending item active and confirmed", () => {
    const items = [item({ id: "M-01", status: "pending" })];
    const next = promoteMemory(items, "M-01", { statement: "Lives in Nara." }, NOW);
    expect(byId(next, "M-01")).toMatchObject({
      status: "active",
      statement: "Lives in Nara.",
      confirmedAt: NOW,
      updatedAt: NOW,
    });
  });

  test("promoting a pending contradiction supersedes its target", () => {
    const items = [
      item({ id: "M-01", statement: "Lives in Tokyo.", status: "active" }),
      item({
        id: "M-02",
        statement: "Moved to Kyoto.",
        status: "pending",
        supersedes: "M-01",
      }),
    ];
    const next = promoteMemory(items, "M-02", undefined, NOW);

    expect(byId(next, "M-01").status).toBe("superseded");
    expect(byId(next, "M-02")).toMatchObject({
      status: "active",
      confirmedAt: NOW,
    });
  });

  test("dismiss archives a pending item and records the reason", () => {
    const items = [item({ id: "M-01", status: "pending" })];
    const next = dismissMemory(items, "M-01", NOW, "Dismissed in review");
    expect(byId(next, "M-01")).toMatchObject({
      status: "archived",
      dismissedReason: "Dismissed in review",
    });
  });
});

describe("expiry", () => {
  const event = (overrides: Partial<MemoryItem> = {}) =>
    item({ kind: "event", statement: "Has an exam.", ...overrides });

  test("is retrievable before the grace window and archived after", () => {
    const before = [event({ expiresAt: NOW - 1 * DAY })];
    expect(isRetrievable(before[0], NOW)).toBe(true);

    const after = [event({ expiresAt: NOW - 31 * DAY })];
    expect(isRetrievable(after[0], NOW)).toBe(false);

    const next = expireMemories(after, NOW);
    expect(next[0].status).toBe("archived");
  });

  test("keeps an event through the grace window", () => {
    const items = [event({ expiresAt: NOW - EVENT_GRACE_MS + 1000 })];
    expect(expireMemories(items, NOW)[0].status).toBe("active");
  });

  test("does not expire facts", () => {
    const items = [item({ expiresAt: NOW - 100 * DAY })];
    expect(expireMemories(items, NOW)[0].status).toBe("active");
  });

  test("non-active items are never retrievable", () => {
    for (const status of ["pending", "superseded", "archived"] as const) {
      expect(isRetrievable(item({ status }), NOW)).toBe(false);
    }
    expect(isRetrievable(item(), NOW)).toBe(true);
  });
});

describe("markUsed", () => {
  test("increments only the selected ids and stamps lastUsedAt", () => {
    const items = [item({ id: "M-01" }), item({ id: "M-02", useCount: 4 })];
    const next = markUsed(items, ["M-02"], NOW);
    expect(byId(next, "M-01")).toMatchObject({ useCount: 0 });
    expect(byId(next, "M-01").lastUsedAt).toBeUndefined();
    expect(byId(next, "M-02")).toMatchObject({ useCount: 5, lastUsedAt: NOW });
  });
});

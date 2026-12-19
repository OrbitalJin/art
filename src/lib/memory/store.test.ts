import { beforeEach, describe, expect, test } from "bun:test";
import { ensureMemoryReady, memoryItems, useMemoryStore } from "./store";
import type { MemoryDraft } from "./types";

const NOW = 1_700_000_000_000;
const ctx = { mode: "auto" as const, now: NOW };

const draft = (overrides: Partial<MemoryDraft> = {}): MemoryDraft => ({
  kind: "fact",
  statement: "Lives in Kyoto.",
  ...overrides,
});

const reset = () =>
  useMemoryStore.setState({ items: [], hydrated: true, hydrationError: null });

const state = () => useMemoryStore.getState();

describe("memory store", () => {
  beforeEach(reset);

  test("saves and exposes the new item", () => {
    const result = state().save(draft({ source: { manual: true } }), ctx);
    expect(result.ok).toBe(true);
    expect(memoryItems()).toHaveLength(1);
    expect(memoryItems()[0].statement).toBe("Lives in Kyoto.");
    expect(memoryItems()[0].source).toEqual({ manual: true });
  });

  test("save in ask mode stores pending", () => {
    state().save(draft(), { ...ctx, mode: "ask" });
    expect(state().selectors.pending()).toHaveLength(1);
    expect(state().selectors.active()).toHaveLength(0);
  });

  test("save rejects a secret and leaves the store untouched", () => {
    const result = state().save(draft({ statement: "password=hunter2" }), ctx);
    expect(result.ok).toBe(false);
    expect(memoryItems()).toHaveLength(0);
  });

  test("update edits in place", () => {
    state().save(draft(), ctx);
    const result = state().update("M-01", { statement: "Lives in Osaka." }, NOW + 1);
    expect(result.ok).toBe(true);
    expect(memoryItems()).toHaveLength(1);
    expect(memoryItems()[0].statement).toBe("Lives in Osaka.");
  });

  test("forget removes and restore brings it back for undo", () => {
    state().save(draft(), ctx);
    const [saved] = memoryItems();
    state().forget("M-01");
    expect(memoryItems()).toHaveLength(0);
    state().restore([saved]);
    expect(memoryItems()).toHaveLength(1);
    expect(memoryItems()[0].id).toBe("M-01");
  });

  test("restore replaces an updated item by id instead of appending", () => {
    state().save(draft(), ctx);
    const [original] = memoryItems();
    state().update("M-01", { statement: "Lives in Osaka." }, NOW + 1);
    expect(memoryItems()[0].statement).toBe("Lives in Osaka.");

    state().restore([original]);

    expect(memoryItems()).toHaveLength(1);
    expect(memoryItems()[0]).toMatchObject({
      id: "M-01",
      statement: "Lives in Kyoto.",
    });
  });

  test("restore re-adds a forgotten item and leaves unrelated items alone", () => {
    state().save(draft(), ctx);
    state().save(draft({ statement: "Prefers tea.", kind: "preference" }), ctx);
    const [forgotten] = memoryItems();
    state().forget("M-01");

    state().restore([forgotten]);

    expect(memoryItems().map((entry) => entry.id)).toEqual(["M-02", "M-01"]);
  });

  test("boot hydration sweeps expired events even without opening the page", async () => {
    state().save(
      draft({
        kind: "event",
        statement: "Has an exam.",
        expiresAt: NOW - 31 * 24 * 60 * 60 * 1000,
      }),
      ctx,
    );

    await ensureMemoryReady();

    expect(memoryItems()[0].status).toBe("archived");
  });

  test("expire leaves the item array untouched when nothing is due", () => {
    state().save(draft(), ctx);
    const before = memoryItems();

    state().expire(NOW);

    expect(memoryItems()).toBe(before);
  });

  test("promote and dismiss handle pending review", () => {
    state().save(draft(), { ...ctx, mode: "ask" });
    state().promote("M-01", { statement: "Lives in Nara." }, NOW + 2);
    expect(memoryItems()[0]).toMatchObject({
      status: "active",
      statement: "Lives in Nara.",
      confirmedAt: NOW + 2,
    });

    state().save(draft({ statement: "Has an exam.", kind: "event" }), { ...ctx, mode: "ask" });
    state().dismiss("M-02", NOW + 3);
    expect(state().selectors.byId("M-02")?.status).toBe("archived");
  });

  test("markUsed records recall", () => {
    state().save(draft(), ctx);
    state().markUsed(["M-01"], NOW + 4);
    expect(memoryItems()[0]).toMatchObject({ useCount: 1, lastUsedAt: NOW + 4 });
  });

  test("expire archives old events", () => {
    state().save(draft({ kind: "event", statement: "Has an exam.", expiresAt: NOW - 31 * 24 * 60 * 60 * 1000 }), ctx);
    state().expire(NOW);
    expect(memoryItems()[0].status).toBe("archived");
  });

  test("replaceAll imports and preserves ids", () => {
    state().save(draft(), ctx);
    const imported = { ...memoryItems()[0], id: "M-09", statement: "Imported." };
    state().replaceAll([imported]);
    expect(memoryItems()).toEqual([imported]);
    expect(state().selectors.byId("M-09")?.statement).toBe("Imported.");
  });

  test("clear empties the notebook", () => {
    state().save(draft(), ctx);
    state().clear();
    expect(memoryItems()).toEqual([]);
    expect(state().selectors.count()).toBe(0);
  });

  test("selectors answer active, pending, pinned, by id, and count", () => {
    state().save(draft(), ctx);
    state().save(draft({ statement: "Prefers tea.", kind: "preference" }), ctx);
    state().update("M-02", { pinned: true }, NOW + 5);
    state().save(draft({ statement: "Has an exam.", kind: "event" }), { ...ctx, mode: "ask" });

    expect(state().selectors.active().map((entry) => entry.id)).toEqual([
      "M-01",
      "M-02",
    ]);
    expect(state().selectors.pending().map((entry) => entry.id)).toEqual(["M-03"]);
    expect(state().selectors.pinned().map((entry) => entry.id)).toEqual(["M-02"]);
    expect(state().selectors.byId("M-01")?.statement).toBe("Lives in Kyoto.");
    expect(state().selectors.count()).toBe(3);
  });
});

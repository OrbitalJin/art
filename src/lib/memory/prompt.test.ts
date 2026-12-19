import { describe, expect, test } from "bun:test";
import { makeShard } from "./schema";
import type { ShardDraft, Shard } from "./types";
import {
  buildMemoryTurn,
  memoryRules,
  recalledMemoryIds,
} from "./prompt";

const NOW = 1_700_000_000_000;

const item = (overrides: Partial<ShardDraft> = {}): Shard =>
  makeShard(
    {
      kind: "fact",
      statement: "Lives in Kyoto.",
      ...overrides,
    },
    { id: `M-${String(counter++).padStart(2, "0")}`, now: NOW },
  );

let counter = 1;

const turn = (overrides: Partial<Parameters<typeof buildMemoryTurn>[0]> = {}) =>
  buildMemoryTurn({
    items: [],
    mode: "auto",
    sessionEnabled: true,
    accessMode: "autonomous",
    quick: false,
    text: "Where should I go for dinner?",
    title: "Dinner plans",
    recent: [],
    ...overrides,
  });

describe("memory prompt", () => {
  test("off mode builds no section and no refs", () => {
    const built = turn({ mode: "off", items: [item()] });

    expect(built).toMatchObject({
      enabled: false,
      prompt: "",
      refs: [],
      coreIds: [],
    });
  });

  test("a private session builds no section even in auto", () => {
    const built = turn({ sessionEnabled: false, items: [item()] });

    expect(built).toMatchObject({ enabled: false, prompt: "", refs: [] });
  });

  test("relevant items are selected from the turn text with their ids", () => {
    const kyoto = item({ statement: "Lives in Kyoto." });
    const built = turn({ items: [kyoto], text: "Tell me about Kyoto." });

    expect(built.enabled).toBe(true);
    expect(built.refs).toEqual([kyoto.id]);
    expect(built.coreIds).toEqual([]);
    expect(built.prompt).toContain(`[${kyoto.id}][fact]`);
    expect(built.prompt).toContain("Lives in Kyoto.");
    expect(built.receipt).toEqual([
      { id: kyoto.id, kind: "fact", statement: "Lives in Kyoto." },
    ]);
    expect("text" in built).toBe(false);
    expect("title" in built).toBe(false);
    expect("recent" in built).toBe(false);
  });

  test("the receipt keeps the source at injection time", () => {
    const sourced = item({
      statement: "Lives in Kyoto.",
      source: { sessionId: "s-1" },
    });
    const built = turn({ items: [sourced], text: "Kyoto" });

    expect(built.receipt[0]).toMatchObject({
      id: sourced.id,
      statement: "Lives in Kyoto.",
      source: { sessionId: "s-1" },
    });
  });

  test("pinned items are core, not refs", () => {
    const pinned: Shard = { ...item({ statement: "Lives in Kyoto." }), pinned: true };
    const built = turn({ items: [pinned] });

    expect(built.coreIds).toEqual([pinned.id]);
    expect(built.refs).toEqual([]);
    expect(built.prompt).toContain(`[${pinned.id}][fact][pinned]`);
  });

  test("an empty memory is enabled with no section", () => {
    const built = turn();

    expect(built.enabled).toBe(true);
    expect(built.prompt).toBe("");
    expect(built.refs).toEqual([]);
  });

  test("a pending item never enters the prompt", () => {
    const pending: Shard = { ...item(), status: "pending" };
    const built = turn({ items: [pending] });

    expect(built.prompt).not.toContain("Lives in Kyoto.");
    expect(built.refs).toEqual([]);
    expect(built.receipt).toEqual([]);
  });
});

describe("recalledMemoryIds", () => {
  test("counts core and non-core ids once, in prompt order", () => {
    expect(
      recalledMemoryIds({ coreIds: ["M-01", "M-02"], refs: ["M-02", "M-03"] }),
    ).toEqual(["M-01", "M-02", "M-03"]);
  });

  test("an off turn has nothing to count", () => {
    expect(recalledMemoryIds({ coreIds: [], refs: [] })).toEqual([]);
  });
});

describe("memory write policy", () => {
  test("a chat turn carries memory writes", () => {
    expect(turn({ quick: false }).writes).toBe(true);
  });

  test("an explicit one-off quick turn drops memory writes", () => {
    expect(turn({ quick: true }).writes).toBe(false);
  });

  test("read-only access drops memory writes", () => {
    expect(turn({ accessMode: "readonly" }).writes).toBe(false);
  });
});

describe("memory rules", () => {
  test("writable turns carry the capture policy", () => {
    const rules = memoryRules(true);

    expect(rules).toContain("durable");
    expect(rules).toContain("Search before saving");
    expect(rules).toContain("supersede");
    expect(rules).toContain("secrets");
    expect(rules).toContain("sensitive");
    expect(rules).toContain("Never recite");
  });

  test("read-only turns say not to write", () => {
    const rules = memoryRules(false);

    expect(rules).toContain("read-only");
    expect(rules).not.toContain("Search before saving");
  });
});

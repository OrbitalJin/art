import { describe, expect, test } from "bun:test";
import { scoreMemory, searchMemory } from "./retrieval";
import type { Shard } from "./types";

const NOW = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const item = (overrides: Partial<Shard> = {}): Shard => ({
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

describe("searchMemory", () => {
  test("matches text across statement, detail, tags, and subject", () => {
    const items = [
      item({ id: "M-01", statement: "Lives in Kyoto." }),
      item({ id: "M-02", statement: "Runs every week.", detail: "Training near Kyoto." }),
      item({ id: "M-03", statement: "Has a trip planned.", tags: ["kyoto"] }),
      item({ id: "M-04", statement: "Prefers trains.", subject: "Kyoto" }),
      item({ id: "M-05", statement: "Likes tea." }),
    ];

    const ids = searchMemory(items, { query: "kyoto", now: NOW }).map(
      (entry) => entry.id,
    );
    expect(ids.sort()).toEqual(["M-01", "M-02", "M-03", "M-04"]);
  });

  test("filters by kind", () => {
    const items = [
      item({ id: "M-01", kind: "fact", statement: "Likes coffee." }),
      item({ id: "M-02", kind: "preference", statement: "Prefers coffee." }),
    ];

    expect(
      searchMemory(items, { kind: "preference", now: NOW }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["M-02"]);
  });

  test("returns only active, non-expired shards", () => {
    const items = [
      item({ id: "M-01", status: "active", statement: "Likes coffee." }),
      item({ id: "M-02", status: "pending", statement: "Likes coffee." }),
      item({ id: "M-03", status: "superseded", statement: "Likes coffee." }),
      item({ id: "M-04", status: "archived", statement: "Likes coffee." }),
      item({
        id: "M-05",
        kind: "event",
        expiresAt: NOW - 31 * DAY,
        statement: "Coffee tasting.",
      }),
    ];

    expect(
      searchMemory(items, { query: "coffee", now: NOW }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["M-01"]);
  });

  test("empty query returns active shards ordered by ranking signals", () => {
    const items = [
      item({ id: "M-01", pinned: true, importance: 1, statement: "Lives in Kyoto." }),
      item({ id: "M-02", pinned: false, importance: 3, statement: "Works as a nurse." }),
      item({ id: "M-03", pinned: false, importance: 1, statement: "Likes tea." }),
    ];

    expect(searchMemory(items, { now: NOW }).map((entry) => entry.id)).toEqual([
      "M-01",
      "M-02",
      "M-03",
    ]);
  });

  test("subject and tag matches outrank incidental lexical matches", () => {
    const items = [
      item({
        id: "M-01",
        statement: "Goes running on Sundays.",
        tags: ["running"],
        subject: "running",
      }),
      item({
        id: "M-02",
        statement: "The running of the office is handled by Sam.",
        tags: [],
      }),
    ];

    expect(
      searchMemory(items, { query: "Tell me about running.", now: NOW })[0].id,
    ).toBe("M-01");
  });

  test("important and pinned items get a boost", () => {
    const items = [
      item({ id: "M-01", statement: "Likes coffee in the morning." }),
      item({ id: "M-02", statement: "Likes coffee in the afternoon.", importance: 3 }),
      item({ id: "M-03", statement: "Likes coffee at night.", pinned: true }),
    ];

    expect(
      searchMemory(items, { query: "coffee", now: NOW }).map((entry) => entry.id),
    ).toEqual(["M-03", "M-02", "M-01"]);
  });

  test("recent use lowers the score", () => {
    const base = { statement: "Likes coffee in the morning." };
    const used = item({ ...base, id: "M-01", lastUsedAt: NOW - 1000 });
    const unused = item({ ...base, id: "M-02" });
    expect(scoreMemory(unused, "coffee", NOW)).toBeGreaterThan(
      scoreMemory(used, "coffee", NOW),
    );
  });

  test("caps returned shards at the requested limit", () => {
    const items = Array.from({ length: 12 }, (_, index) =>
      item({
        id: `M-${String(index + 1).padStart(2, "0")}`,
        statement: `Enjoys coffee number ${index}.`,
      }),
    );

    expect(searchMemory(items, { query: "coffee", limit: 2, now: NOW })).toHaveLength(2);
    expect(searchMemory(items, { query: "coffee", now: NOW })).toHaveLength(10);
  });

  test("non-matching queries return nothing", () => {
    const items = [item({ id: "M-01", statement: "Lives in Kyoto." })];
    expect(searchMemory(items, { query: "marathon", now: NOW })).toEqual([]);
  });
});

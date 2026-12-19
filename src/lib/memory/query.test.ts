import { describe, expect, test } from "bun:test";
import {
  filterMemories,
  memoryCounts,
  relatedMemories,
  sourceHref,
  sourceLabel,
} from "./query";
import type { MemoryItem } from "./types";

const NOW = 1_700_000_000_000;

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
  createdAt: NOW,
  updatedAt: NOW,
  useCount: 0,
  ...overrides,
});

describe("filterMemories", () => {
  const items = [
    item({
      id: "M-01",
      statement: "Lives in Kyoto.",
      detail: "Moved from Tokyo in Dec.",
      tags: ["home", "japan"],
      updatedAt: NOW - 1,
    }),
    item({
      id: "M-02",
      kind: "preference",
      statement: "Prefers train routes.",
      tags: ["travel"],
      updatedAt: NOW - 2,
    }),
    item({
      id: "M-03",
      kind: "person",
      statement: "Sister is called Mina.",
      updatedAt: NOW - 3,
    }),
    item({
      id: "M-04",
      kind: "event",
      statement: "Runs the Kyoto marathon.",
      status: "pending",
      updatedAt: NOW - 4,
    }),
    item({
      id: "M-05",
      statement: "Old address.",
      status: "superseded",
      updatedAt: NOW - 5,
    }),
    item({
      id: "M-06",
      kind: "project",
      statement: "Building Art.",
      status: "archived",
      updatedAt: NOW - 6,
    }),
  ];

  test("search matches statement, detail, and tags case-insensitively", () => {
    const ids = (query: string) =>
      filterMemories(items, { query }).map((entry) => entry.id);

    expect(ids("KYOTO")).toEqual(["M-01", "M-04"]);
    expect(ids("tokyo")).toEqual(["M-01"]);
    expect(ids("japan")).toEqual(["M-01"]);
    expect(ids("  train  ")).toEqual(["M-02"]);
    expect(ids("")).toEqual(["M-01", "M-02", "M-03", "M-04"]);
  });

  test("a multi-word query requires every word", () => {
    expect(filterMemories(items, { query: "kyoto marathon" }).map((i) => i.id)).toEqual([
      "M-04",
    ]);
    expect(filterMemories(items, { query: "kyoto sister" })).toEqual([]);
  });

  test("kind filters keep active and pending items of that kind", () => {
    const ids = (filter: Parameters<typeof filterMemories>[1]["filter"]) =>
      filterMemories(items, { filter }).map((entry) => entry.id);

    expect(ids("preference")).toEqual(["M-02"]);
    expect(ids("event")).toEqual(["M-04"]);
    expect(ids("project")).toEqual([]);
  });

  test("the pending filter keeps only pending items", () => {
    expect(filterMemories(items, { filter: "pending" }).map((i) => i.id)).toEqual([
      "M-04",
    ]);
  });

  test("all hides superseded and archived items", () => {
    expect(filterMemories(items, { filter: "all" }).map((i) => i.id)).toEqual([
      "M-01",
      "M-02",
      "M-03",
      "M-04",
    ]);
  });

  test("pinned items sort first, then most recently updated", () => {
    const pinned = item({ id: "M-07", statement: "Prefers short answers.", pinned: true });
    expect(filterMemories([...items, pinned], {}).map((i) => i.id)[0]).toBe("M-07");
  });
});

describe("memoryCounts", () => {
  test("counts match what each filter shows", () => {
    const items = [
      item({ id: "M-01", kind: "fact" }),
      item({ id: "M-02", kind: "preference" }),
      item({ id: "M-03", kind: "person", status: "pending" }),
      item({ id: "M-04", kind: "event" }),
      item({ id: "M-05", kind: "fact", status: "superseded" }),
      item({ id: "M-06", kind: "rule", status: "archived" }),
    ];

    const counts = memoryCounts(items);
    expect(counts.all).toBe(4);
    expect(counts.fact).toBe(1);
    expect(counts.preference).toBe(1);
    expect(counts.person).toBe(1);
    expect(counts.project).toBe(0);
    expect(counts.event).toBe(1);
    expect(counts.pending).toBe(1);

    for (const filter of ["all", "fact", "person", "event", "pending"] as const) {
      expect(counts[filter]).toBe(
        filterMemories(items, { filter }).length,
      );
    }
  });
});

describe("relatedMemories", () => {
  const target = item({
    id: "M-01",
    kind: "fact",
    subject: "Kyoto",
    tags: ["home", "japan"],
  });

  test("ranks same-subject and shared-tag items above plain kind matches", () => {
    const items = [
      target,
      item({ id: "M-02", kind: "fact", statement: "Kyoto is rainy in June." }),
      item({ id: "M-03", kind: "fact", subject: "Kyoto", statement: "Lives near the river." }),
      item({ id: "M-04", kind: "event", tags: ["japan"], statement: "Visited Nara." }),
    ];

    expect(relatedMemories(items, target).map((i) => i.id)).toEqual([
      "M-03",
      "M-04",
      "M-02",
    ]);
  });

  test("excludes itself, pending, and archived items", () => {
    const items = [
      target,
      item({ id: "M-02", kind: "fact", subject: "Kyoto", status: "pending" }),
      item({ id: "M-03", kind: "fact", subject: "Kyoto", status: "archived" }),
      item({ id: "M-04", kind: "fact", subject: "Kyoto" }),
    ];

    expect(relatedMemories(items, target).map((i) => i.id)).toEqual(["M-04"]);
  });

  test("respects the limit", () => {
    const items = [
      target,
      ...Array.from({ length: 6 }, (_, index) =>
        item({ id: `M-1${index}`, kind: "fact", subject: "Kyoto" }),
      ),
    ];
    expect(relatedMemories(items, target, 3)).toHaveLength(3);
  });
});

describe("sourceLabel and sourceHref", () => {
  test("names each kind of source", () => {
    expect(sourceLabel(item({ source: { manual: true } }))).toBe("Added manually");
    expect(sourceLabel(item({ source: { sessionId: "s-1", messageId: "m-1" } }))).toBe(
      "Chat session",
    );
    expect(sourceLabel(item({ source: { journalId: "p-1" } }))).toBe("Journal entry");
    expect(sourceLabel(item())).toBe("No source");
  });

  test("links only sources that have a page", () => {
    expect(sourceHref(item({ source: { sessionId: "s-1" } }))).toBe("/session/s-1");
    expect(sourceHref(item({ source: { journalId: "p-1" } }))).toBe("/journal/p-1");
    expect(sourceHref(item({ source: { manual: true } }))).toBeNull();
    expect(sourceHref(item())).toBeNull();
  });
});

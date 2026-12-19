import { describe, expect, test } from "bun:test";
import {
  CORE_TOKEN_BUDGET,
  RELEVANT_TOKEN_BUDGET,
  estimateTokens,
  formatMemoryPrompt,
  promptLine,
  promptPreview,
  scoreMemory,
  selectMemory,
} from "./retrieval";
import type { MemoryItem } from "./types";

const NOW = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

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

describe("estimateTokens", () => {
  test("is ceil(chars / 4)", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("a")).toBe(1);
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("abcde")).toBe(2);
  });
});

describe("promptLine", () => {
  test("includes id, kind, pinned, statement, and detail", () => {
    expect(
      promptLine(
        item({ id: "M-04", kind: "fact", pinned: true, statement: "Lives in Kyoto.", detail: "Moved from Tokyo in Dec 2026." }),
      ),
    ).toBe("- [M-04][fact][pinned] Lives in Kyoto. Moved from Tokyo in Dec 2026.");
  });

  test("omits the pinned marker when not pinned", () => {
    expect(promptLine(item({ id: "M-18", kind: "preference", statement: "Prefers train routes over driving." }))).toBe(
      "- [M-18][preference] Prefers train routes over driving.",
    );
  });

  test("preview matches the line", () => {
    const memory = item({ pinned: true });
    expect(promptPreview(memory)).toBe(promptLine(memory));
  });
});

describe("selectMemory core", () => {
  test("core is pinned plus importance-3 preferences", () => {
    const items = [
      item({ id: "M-01", pinned: true, statement: "Lives in Kyoto." }),
      item({ id: "M-02", kind: "preference", importance: 3, statement: "Prefers concise answers." }),
      item({ id: "M-03", kind: "preference", importance: 2, statement: "Likes tea." }),
      item({ id: "M-04", kind: "fact", importance: 3, statement: "Works as a nurse." }),
    ];
    const selection = selectMemory(items, { text: "hello", now: NOW });
    expect(selection.core.map((entry) => entry.id)).toEqual(["M-01", "M-02"]);
    expect(selection.prompt).toContain("# MEMORY");
    expect(selection.prompt).toContain("- [M-01][fact][pinned] Lives in Kyoto.");
    expect(selection.prompt).toContain("- [M-02][preference] Prefers concise answers.");
  });

  test("core ignores pending, superseded, archived, and expired events", () => {
    const items = [
      item({ id: "M-01", pinned: true, status: "pending" }),
      item({ id: "M-02", pinned: true, status: "superseded" }),
      item({ id: "M-03", pinned: true, status: "archived" }),
      item({ id: "M-04", kind: "event", pinned: true, expiresAt: NOW - 31 * DAY }),
    ];
    const selection = selectMemory(items, { now: NOW });
    expect(selection.core).toEqual([]);
  });

  test("core respects the token budget and drops low priority", () => {
    const big = "word ".repeat(200).trim();
    const items = [
      item({ id: "M-01", pinned: true, importance: 3, statement: `${big} one` }),
      item({ id: "M-02", pinned: true, importance: 2, statement: `${big} two` }),
      item({ id: "M-03", pinned: true, importance: 2, statement: `${big} three` }),
    ];
    const selection = selectMemory(items, { now: NOW });
    expect(selection.core.length).toBeLessThan(items.length);
    expect(selection.coreTokens).toBeLessThanOrEqual(CORE_TOKEN_BUDGET);
  });
});

describe("selectMemory relevant", () => {
  test("returns active non-core items scored against the turn", () => {
    const items = [
      item({ id: "M-01", statement: "Training for a half marathon in April." }),
      item({ id: "M-02", statement: "Lives in Kyoto." }),
      item({ id: "M-03", statement: "Has an exam in April.", kind: "event", expiresAt: NOW + 30 * DAY }),
    ];
    const selection = selectMemory(items, {
      text: "How should I plan my marathon training?",
      now: NOW,
    });
    expect(selection.relevant.map((entry) => entry.id)).toContain("M-01");
    expect(selection.relevant.map((entry) => entry.id)).not.toContain("M-02");
    expect(selection.refs).toEqual(selection.relevant.map((entry) => entry.id));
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
    const selection = selectMemory(items, { text: "Tell me about running.", now: NOW });
    expect(selection.relevant[0].id).toBe("M-01");
  });

  test("important items get a boost", () => {
    const items = [
      item({ id: "M-01", statement: "Likes coffee in the morning." }),
      item({ id: "M-02", statement: "Likes coffee in the afternoon.", importance: 3 }),
    ];
    const selection = selectMemory(items, { text: "coffee", now: NOW });
    expect(selection.relevant[0].id).toBe("M-02");
  });

  test("recent use lowers the score", () => {
    const base = { statement: "Likes coffee in the morning." };
    const used = item({ ...base, id: "M-01", lastUsedAt: NOW - 1000 });
    const unused = item({ ...base, id: "M-02" });
    expect(scoreMemory(unused, { text: "coffee", now: NOW })).toBeGreaterThan(
      scoreMemory(used, { text: "coffee", now: NOW }),
    );
  });

  test("caps relevant at eight items", () => {
    const items = Array.from({ length: 12 }, (_, index) =>
      item({ id: `M-${String(index + 1).padStart(2, "0")}`, statement: `Enjoys coffee number ${index}.` }),
    );
    const selection = selectMemory(items, { text: "coffee", now: NOW });
    expect(selection.relevant).toHaveLength(8);
  });

  test("enforces the relevant token budget", () => {
    const big = "coffee ".repeat(150).trim();
    const items = Array.from({ length: 8 }, (_, index) =>
      item({ id: `M-${String(index + 1).padStart(2, "0")}`, statement: `${big} ${index}` }),
    );
    const selection = selectMemory(items, { text: "coffee", now: NOW });
    expect(selection.relevantTokens).toBeLessThanOrEqual(RELEVANT_TOKEN_BUDGET);
    expect(selection.relevant.length).toBeLessThan(items.length);
  });

  test("core items are excluded from relevant", () => {
    const items = [item({ id: "M-01", pinned: true, statement: "Likes coffee." })];
    const selection = selectMemory(items, { text: "coffee", now: NOW });
    expect(selection.core.map((entry) => entry.id)).toEqual(["M-01"]);
    expect(selection.relevant).toEqual([]);
    expect(selection.refs).toEqual([]);
  });

  test("non-retrievable items are never selected", () => {
    const items = [
      item({ id: "M-01", status: "pending", statement: "Likes coffee." }),
      item({ id: "M-02", status: "superseded", statement: "Likes coffee." }),
      item({ id: "M-03", status: "archived", statement: "Likes coffee." }),
      item({ id: "M-04", kind: "event", expiresAt: NOW - 31 * DAY, statement: "Coffee tasting." }),
    ];
    const selection = selectMemory(items, { text: "coffee", now: NOW });
    expect(selection.core).toEqual([]);
    expect(selection.relevant).toEqual([]);
    expect(selection.prompt).toBe("");
  });
});

describe("formatMemoryPrompt", () => {
  test("uses the exact header and lines", () => {
    const core = [item({ id: "M-01", pinned: true, statement: "Lives in Kyoto." })];
    const relevant = [item({ id: "M-02", statement: "Training for a marathon." })];
    expect(formatMemoryPrompt(core, relevant)).toBe(
      "# MEMORY\nThings you know about the user. Use them only when relevant.\nNever recite this list unprompted.\n\n- [M-01][fact][pinned] Lives in Kyoto.\n- [M-02][fact] Training for a marathon.",
    );
  });

  test("returns an empty string when there is nothing to inject", () => {
    expect(formatMemoryPrompt([], [])).toBe("");
  });

  test("selectMemory returns the same prompt", () => {
    const items = [item({ id: "M-01", pinned: true }), item({ id: "M-02", statement: "Training for a marathon." })];
    const selection = selectMemory(items, { text: "marathon", now: NOW });
    expect(selection.prompt).toBe(formatMemoryPrompt(selection.core, selection.relevant));
    expect(selection.prompt).toContain("- [M-02][fact] Training for a marathon.");
  });
});

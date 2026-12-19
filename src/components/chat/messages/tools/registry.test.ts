import { describe, expect, test } from "bun:test";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import { PLAN_TOOL_NAME } from "@/lib/ai/tools/plan";
import {
  LEGACY_MEMORY_FORGET_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  LEGACY_MEMORY_UPDATE_TOOL_NAME,
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import type { ToolSurface } from "./types";
import { resolveTool } from "./registry";
import { genericRenderer } from "./renderers/generic";

const questionInput = {
  questions: [
    {
      header: "Scope",
      question: "Which folders should I scan?",
      options: [{ label: "Docs" }, { label: "Downloads" }],
    },
  ],
};

const questionBlock = (overrides: Partial<ToolCallBlock> = {}): ToolCallBlock => ({
  id: "call-1",
  toolName: ASK_USER_TOOL_NAME,
  input: questionInput,
  state: "executing",
  ...overrides,
});

describe("resolveTool", () => {
  const surfaceCases: Array<{
    name: string;
    block: ToolCallBlock;
    surface: ToolSurface;
  }> = [
    {
      name: "an answered question resolves to its result card",
      block: questionBlock({
        state: "result",
        output: {
          skipped: false,
          answers: [
            { question: "Which folders should I scan?", selected: ["Docs"] },
          ],
        },
      }),
      surface: "card",
    },
    {
      name: "a question awaiting an answer stays interactive",
      block: questionBlock(),
      surface: "question",
    },
    {
      name: "a skipped question resolves to its result card",
      block: questionBlock({
        state: "result",
        output: { skipped: true, answers: [] },
      }),
      surface: "card",
    },
    {
      name: "a denied question resolves to its result card",
      block: questionBlock({
        state: "error",
        output: "Tool call denied",
        approval: { id: "approval-1", status: "rejected" },
      }),
      surface: "card",
    },
    {
      name: "a failed question resolves to its result card",
      block: questionBlock({ state: "error", output: "Question cancelled" }),
      surface: "card",
    },
    {
      name: "another ask tool follows the same rule while it runs",
      block: {
        id: "call-2",
        toolName: PLAN_TOOL_NAME,
        input: { steps: [] },
        state: "executing",
      },
      surface: "question",
    },
    {
      name: "another ask tool follows the same rule once it has a result",
      block: {
        id: "call-2",
        toolName: PLAN_TOOL_NAME,
        input: { steps: [] },
        state: "result",
        output: { steps: [] },
      },
      surface: "card",
    },
    {
      name: "a result tool is a card",
      block: {
        id: "call-3",
        toolName: "news_search",
        input: { query: "news" },
        state: "result",
        output: { results: [] },
      },
      surface: "card",
    },
    {
      name: "a read tool stays in the ledger",
      block: {
        id: "call-4",
        toolName: "read_file",
        input: { path: "a.txt" },
        state: "result",
        output: { content: "ok" },
      },
      surface: "ledger",
    },
    {
      name: "the signal tool renders inline, with no ledger row",
      block: {
        id: "call-7",
        toolName: DONE_TOOL_NAME,
        input: { summary: "Finished." },
        state: "result",
        output: { summary: "Finished." },
      },
      surface: "inline",
    },
    {
      name: "a declared surface still overrides the consequence",
      block: {
        id: "call-5",
        toolName: "read_image",
        input: { path: "a.png" },
        state: "result",
        output: {},
      },
      surface: "card",
    },
    {
      name: "memory search is a From memory card",
      block: {
        id: "call-m1",
        toolName: SHARD_SEARCH_TOOL_NAME,
        input: { query: "kyoto" },
        state: "result",
        output: { items: [], count: 0 },
      },
      surface: "card",
    },
    {
      name: "memory read stays in the ledger",
      block: {
        id: "call-m2",
        toolName: SHARD_READ_TOOL_NAME,
        input: { id: "M-01" },
        state: "result",
        output: { found: true },
      },
      surface: "ledger",
    },
    {
      name: "memory update is a ledger write",
      block: {
        id: "call-m3",
        toolName: SHARD_UPDATE_TOOL_NAME,
        input: { id: "M-01", statement: "Lives in Kyoto." },
        state: "result",
        output: { ok: true },
      },
      surface: "ledger",
    },
    {
      name: "memory forget is a dangerous ledger write",
      block: {
        id: "call-m4",
        toolName: SHARD_FORGET_TOOL_NAME,
        input: { id: "M-01" },
        state: "result",
        output: { ok: true },
      },
      surface: "ledger",
    },
    {
      name: "memory save keeps a ledger renderer but is grouped by the flow",
      block: {
        id: "call-m5",
        toolName: SHARD_SAVE_TOOL_NAME,
        input: { kind: "fact", statement: "Lives in Kyoto." },
        state: "result",
        output: { ok: true, status: "active" },
      },
      surface: "ledger",
    },
  ];

  for (const { name, block, surface } of surfaceCases) {
    test(name, () => {
      expect(resolveTool(block).surface).toBe(surface);
    });
  }

  test("the result card carries the question's summary and detail", () => {
    const resolved = resolveTool(
      questionBlock({
        state: "result",
        output: {
          skipped: false,
          answers: [
            { question: "Which folders should I scan?", selected: ["Docs"] },
          ],
        },
      }),
    );

    expect(resolved.surface).toBe("card");
    expect(resolved.entry.Summary).toBeDefined();
    expect(resolved.entry.Detail).toBeDefined();
  });

  test("the signal tool shows its summary inline", () => {
    const resolved = resolveTool({
      id: "call-8",
      toolName: DONE_TOOL_NAME,
      input: { summary: "Finished." },
      state: "result",
      output: { summary: "Finished." },
    });

    expect(resolved.entry.summary?.(resolved.input)).toBe("Finished.");
  });

  test("an unknown tool falls back to the generic renderer", () => {
    const resolved = resolveTool({
      id: "call-6",
      toolName: "made_up_tool",
      input: { anything: true },
      state: "result",
      output: { ok: true },
    });

    expect(resolved.entry).toBe(genericRenderer);
    expect(resolved.surface).toBe("ledger");
  });
});

describe("memory renderers", () => {
  const block = (
    toolName: string,
    input: unknown,
    output: unknown,
  ): ToolCallBlock => ({
    id: `call-${toolName}`,
    toolName,
    input,
    state: "result",
    output,
  });

  test("the search card is titled From memory and parses its result", () => {
    const resolved = resolveTool(
      block(SHARD_SEARCH_TOOL_NAME, { query: "kyoto" }, {
        items: [],
        count: 0,
      }),
    );

    expect(resolved.entry).not.toBe(genericRenderer);
    expect(resolved.entry.title).toBe("From memory");
    expect(resolved.output).toEqual({ items: [], count: 0 });
  });

  test("read, update, forget, and save have their own entries", () => {
    const names = [
      SHARD_READ_TOOL_NAME,
      SHARD_UPDATE_TOOL_NAME,
      SHARD_FORGET_TOOL_NAME,
      SHARD_SAVE_TOOL_NAME,
    ];

    for (const toolName of names) {
      expect(resolveTool(block(toolName, {}, {})).entry).not.toBe(
        genericRenderer,
      );
    }
  });

  test("retired memory_* names resolve to the same renderers as shard_*", () => {
    const pairs = [
      [LEGACY_MEMORY_SEARCH_TOOL_NAME, SHARD_SEARCH_TOOL_NAME],
      [LEGACY_MEMORY_READ_TOOL_NAME, SHARD_READ_TOOL_NAME],
      [LEGACY_MEMORY_UPDATE_TOOL_NAME, SHARD_UPDATE_TOOL_NAME],
      [LEGACY_MEMORY_FORGET_TOOL_NAME, SHARD_FORGET_TOOL_NAME],
      [LEGACY_MEMORY_SAVE_TOOL_NAME, SHARD_SAVE_TOOL_NAME],
    ];

    for (const [legacy, active] of pairs) {
      const legacyEntry = resolveTool(block(legacy, {}, {})).entry;
      expect(legacyEntry).not.toBe(genericRenderer);
      expect(legacyEntry).toBe(resolveTool(block(active, {}, {})).entry);
    }
  });

  test("forget is marked dangerous and every write declares a consequence", () => {
    expect(resolveTool(block(SHARD_FORGET_TOOL_NAME, {}, {})).entry).toMatchObject({
      consequence: "write",
      danger: true,
    });
    expect(resolveTool(block(SHARD_UPDATE_TOOL_NAME, {}, {})).entry).toMatchObject({
      consequence: "write",
    });
    expect(resolveTool(block(SHARD_SAVE_TOOL_NAME, {}, {})).entry).toMatchObject({
      consequence: "write",
    });
    expect(resolveTool(block(SHARD_READ_TOOL_NAME, {}, {})).entry).toMatchObject({
      consequence: "read",
    });
  });
});

import { describe, expect, test } from "bun:test";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import { PLAN_TOOL_NAME } from "@/lib/ai/tools/plan";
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

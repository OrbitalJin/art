import { describe, expect, test } from "bun:test";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { resolveTool, type ResolvedTool } from "../../registry";

const questionBlock = (overrides: Partial<ToolCallBlock> = {}): ToolCallBlock => ({
  id: "call-1",
  toolName: ASK_USER_TOOL_NAME,
  input: {
    questions: [
      {
        header: "Scope",
        question: "Which folders should I scan?",
        options: [{ label: "Docs" }, { label: "Downloads" }],
      },
    ],
  },
  state: "executing",
  ...overrides,
});

/** What the card renders, resolved exactly as the flow resolves it. */
const surfaces = (block: ToolCallBlock) => {
  const resolved: ResolvedTool = resolveTool(block);
  const render = (component: ResolvedTool["entry"]["Detail"]): string =>
    component
      ? renderToStaticMarkup(
          component({
            block: resolved.block,
            input: resolved.input,
            output: resolved.output,
          }) as ReactElement,
        )
      : "";
  return {
    summary: render(resolved.entry.Summary),
    detail: render(resolved.entry.Detail),
  };
};

describe("ask_user result card", () => {
  test("a failed question shows the error the call reported", () => {
    const { summary, detail } = surfaces(
      questionBlock({ state: "error", output: "Question cancelled by user" }),
    );

    expect(detail).toContain("Question cancelled by user");
    expect(summary).toContain("failed");
  });

  test("a failed question with no error text still reads as a failure", () => {
    const { summary, detail } = surfaces(questionBlock({ state: "error" }));

    expect(detail).toContain("Tool call failed");
    expect(summary).toContain("failed");
  });
});

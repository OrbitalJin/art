import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { MessageBody } from "./parts";

const message = (parts: Array<Record<string, unknown>>): ChatUIMessage =>
  ({
    id: "a1",
    role: "assistant",
    parts,
  }) as unknown as ChatUIMessage;

describe("reasoning grouping", () => {
  test("contiguous reasoning, even across step boundaries, is one fold", () => {
    const markup = renderToStaticMarkup(
      <MessageBody
        message={message([
          { type: "reasoning", text: "first" },
          { type: "step-start" },
          { type: "reasoning", text: "second" },
          { type: "reasoning", text: "third" },
          { type: "text", text: "Done." },
        ])}
      />,
    );

    expect(markup.match(/Reasoning/g)).toHaveLength(1);
    expect(markup).toContain("Done.");
  });

  test("an empty streaming message shows the same live thinking row", () => {
    const markup = renderToStaticMarkup(
      <MessageBody message={message([])} streaming />,
    );

    expect(markup).toContain('data-slot="thinking"');
    expect(markup).toContain("Thinking");
    expect(markup).toContain('data-slot="thinking-mark"');
    expect(markup).not.toContain("bg-emerald-500");
  });

  test("text between reasoning keeps two folds", () => {
    const markup = renderToStaticMarkup(
      <MessageBody
        message={message([
          { type: "reasoning", text: "first" },
          { type: "text", text: "Middle." },
          { type: "reasoning", text: "second" },
        ])}
      />,
    );

    expect(markup.match(/Reasoning/g)).toHaveLength(2);
  });
});

import { beforeEach, describe, expect, test } from "bun:test";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  SHARD_FORGET_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import { useMemoryStore } from "@/lib/memory/store";
import type { Shard, ShardStatus } from "@/lib/memory/types";
import {
  recalledShardsOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { resolveTool, type ResolvedTool } from "../../registry";
import { MessageBody } from "../../../parts";
import { MemoryCaptureGroup } from "./capture";
import { RecallHint } from "./receipt";

const NOW = 1_700_000_000_000;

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
  createdAt: NOW,
  updatedAt: NOW,
  useCount: 0,
  ...overrides,
});

const saveBlock = (options: {
  id: string;
  item?: Shard;
  status?: ShardStatus;
  error?: string;
  state?: ToolCallBlock["state"];
}): ToolCallBlock => ({
  id: options.id,
  toolName: SHARD_SAVE_TOOL_NAME,
  input: { kind: "fact", statement: options.item?.statement ?? "Lives in Kyoto." },
  state: options.state ?? "result",
  output: options.error
    ? { ok: false, error: options.error }
    : { ok: true, item: options.item ?? item(), status: options.status ?? "active" },
});

/** What a card renders, resolved exactly as the flow resolves it. */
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
    resolved,
    summary: render(resolved.entry.Summary),
    detail: render(resolved.entry.Detail),
  };
};

const messageWithSaves = (): ChatUIMessage =>
  ({
    id: "a1",
    role: "assistant",
    parts: [
      {
        type: `tool-${SHARD_SAVE_TOOL_NAME}`,
        toolCallId: "c1",
        state: "output-available",
        input: { kind: "fact", statement: "Lives in Kyoto." },
        output: { ok: true, item: item(), status: "active" },
      },
      { type: "text", text: "Noted." },
      {
        type: `tool-${SHARD_SAVE_TOOL_NAME}`,
        toolCallId: "c2",
        state: "output-available",
        input: { kind: "preference", statement: "Prefers trains." },
        output: {
          ok: true,
          item: item({
            id: "M-02",
            kind: "preference",
            statement: "Prefers trains.",
          }),
          status: "active",
        },
      },
    ],
  }) as unknown as ChatUIMessage;

beforeEach(() => {
  useMemoryStore.setState({ items: [], hydrated: true, hydrationError: null });
});

describe("grouped capture row", () => {
  test("two saves render one row that expands to both items", () => {
    const markup = renderToStaticMarkup(
      <MemoryCaptureGroup
        blocks={[
          saveBlock({
            id: "c1",
            item: item({ source: { manual: true } }),
          }),
          saveBlock({
            id: "c2",
            item: item({
              id: "M-02",
              kind: "preference",
              statement: "Prefers trains.",
              source: { manual: true },
            }),
          }),
        ]}
        defaultOpen
      />,
    );

    expect(markup).toContain("Remembered");
    expect(markup).toContain("2 things");
    expect(markup.match(/Remembered/g)).toHaveLength(1);
    expect(markup).toContain("Lives in Kyoto.");
    expect(markup).toContain("Prefers trains.");
    expect(markup).toContain("Fact");
    expect(markup).toContain("Preference");
    expect(markup).toContain("Added manually");
    expect(markup).toContain("Undo");
  });

  test("a message with two saves renders exactly one capture row", () => {
    const markup = renderToStaticMarkup(
      <MessageBody message={messageWithSaves()} />,
    );

    expect(markup.match(/Remembered/g)).toHaveLength(1);
    expect(markup).toContain("2 things");
    expect(markup).not.toContain("Remembered 1");
  });

  test("a pending save says Pending review", () => {
    const markup = renderToStaticMarkup(
      <MemoryCaptureGroup
        blocks={[
          saveBlock({
            id: "c1",
            item: item({ status: "pending", statement: "Has diabetes." }),
            status: "pending",
          }),
        ]}
        defaultOpen
      />,
    );

    expect(markup).toContain("Waiting for review");
    expect(markup).toContain("Has diabetes.");
    expect(markup).toContain("Undo");
  });

  test("a failed save reads as a plain error", () => {
    const markup = renderToStaticMarkup(
      <MemoryCaptureGroup
        blocks={[
          saveBlock({
            id: "c1",
            error: "This looks like a secret or credential, so it was not saved.",
          }),
        ]}
        defaultOpen
      />,
    );

    expect(markup).toContain("Couldn&#x27;t remember");
    expect(markup).toContain("This looks like a secret");
  });

  test("a legacy memory_save block still renders the capture row", () => {
    const legacyMessage = {
      id: "legacy-a1",
      role: "assistant",
      parts: [
        {
          type: `tool-${LEGACY_MEMORY_SAVE_TOOL_NAME}`,
          toolCallId: "legacy-c1",
          state: "output-available",
          input: { kind: "fact", statement: "Lives in Kyoto." },
          output: { ok: true, item: item(), status: "active" },
        },
      ],
    } as unknown as ChatUIMessage;

    const markup = renderToStaticMarkup(
      <MessageBody message={legacyMessage} />,
    );

    expect(markup).toContain("Remembered");
    expect(markup).toContain("Lives in Kyoto.");
  });

  test("a row with no result yet is still one remembering row", () => {
    const markup = renderToStaticMarkup(
      <MemoryCaptureGroup
        blocks={[
          {
            id: "c1",
            toolName: SHARD_SAVE_TOOL_NAME,
            input: { kind: "fact", statement: "Lives in Kyoto." },
            state: "executing",
          },
        ]}
        defaultOpen
      />,
    );

    expect(markup).toContain("Remembering");
  });
});

describe("From memory card", () => {
  const block = (items: Shard[]): ToolCallBlock => ({
    id: "search-1",
    toolName: SHARD_SEARCH_TOOL_NAME,
    input: { query: "kyoto" },
    state: "result",
    output: { items, count: items.length },
  });

  test("lists each memory's statement, kind, and source", () => {
    const { resolved, summary, detail } = surfaces(
      block([item({ source: { manual: true } })]),
    );

    expect(resolved.entry.title).toBe("From memory");
    expect(summary).toContain("1 shard");
    expect(detail).toContain("Lives in Kyoto.");
    expect(detail).toContain("Fact");
    expect(detail).toContain("Added manually");
  });

  test("an empty result says so explicitly", () => {
    const { summary, detail } = surfaces(block([]));

    expect(summary).toContain("nothing found");
    expect(detail).toContain("Nothing found in memory.");
  });
});

describe("invisible memory tools", () => {
  test("a lookup leaves no tool surface in the transcript", () => {
    const message = {
      id: "lookup-a1",
      role: "assistant",
      parts: [
        { type: "text", text: "Yes — April 16th." },
        {
          type: `tool-${SHARD_SEARCH_TOOL_NAME}`,
          toolCallId: "lookup-c1",
          state: "output-available",
          input: { query: "birthday" },
          output: { items: [item()], count: 1 },
        },
      ],
    } as unknown as ChatUIMessage;

    const markup = renderToStaticMarkup(<MessageBody message={message} />);
    expect(markup).toContain("Yes — April 16th.");
    expect(markup).not.toContain("From memory");
    expect(markup).not.toContain("nothing found");
  });

  test("a forget call leaves no card in the transcript", () => {
    const message = {
      id: "forget-a1",
      role: "assistant",
      parts: [
        {
          type: `tool-${SHARD_FORGET_TOOL_NAME}`,
          toolCallId: "forget-c1",
          state: "output-available",
          input: { id: "M-01" },
          output: { ok: true, item: item() },
        },
      ],
    } as unknown as ChatUIMessage;

    const markup = renderToStaticMarkup(<MessageBody message={message} />);
    expect(markup).not.toContain("Removed from memory");
    expect(markup).not.toContain("Forgotten");
  });
});

describe("tool-derived recall hint", () => {
  test("counts shards returned by completed recall tool calls and expands to them", () => {
    const message = {
      id: "recall-a1",
      role: "assistant",
      parts: [
        {
          type: `tool-${SHARD_SEARCH_TOOL_NAME}`,
          toolCallId: "recall-c1",
          state: "output-available",
          input: { query: "kyoto" },
          output: {
            items: [
              item({ id: "M-02", source: { sessionId: "s-1" } }),
              item({ id: "M-03", statement: "Prefers trains." }),
            ],
            count: 2,
          },
        },
      ],
    } as unknown as ChatUIMessage;

    const entries = recalledShardsOf(message);
    const markup = renderToStaticMarkup(
      <RecallHint entries={entries} defaultOpen />,
    );

    expect(markup).toContain("Recalled 2 memories");
    expect(markup).toContain("Lives in Kyoto.");
    expect(markup).toContain("Prefers trains.");
    expect(markup).toContain("Chat session");
  });

  test("a message with no recall tool results has no hint", () => {
    expect(renderToStaticMarkup(<RecallHint entries={[]} />)).toBe("");
  });

  test("legacy metadata receipt does not render a hint", () => {
    const message = {
      id: "legacy-receipt",
      role: "assistant",
      metadata: {
        shardRefs: ["M-02"],
        shardReceipt: [
          { id: "M-02", kind: "fact", statement: "Lives in Tokyo." },
        ],
      },
      parts: [{ type: "text", text: "Sure." }],
    } as unknown as ChatUIMessage;

    expect(recalledShardsOf(message)).toEqual([]);
    expect(
      renderToStaticMarkup(
        <RecallHint entries={recalledShardsOf(message)} defaultOpen />,
      ),
    ).toBe("");
  });

  test("a legacy memory_search part still contributes to the hint", () => {
    const message = {
      id: "legacy-tool",
      role: "assistant",
      parts: [
        {
          type: "tool-memory_search",
          toolCallId: "legacy-c1",
          state: "output-available",
          input: { query: "kyoto" },
          output: { items: [item()], count: 1 },
        },
      ],
    } as unknown as ChatUIMessage;

    const entries = recalledShardsOf(message);
    expect(entries).toHaveLength(1);
    expect(renderToStaticMarkup(<RecallHint entries={entries} />)).toContain(
      "Recalled 1 memory",
    );
  });
});

describe("forget memory card", () => {
  test("says the shard was removed", () => {
    const { detail } = surfaces({
      id: "forget-1",
      toolName: SHARD_FORGET_TOOL_NAME,
      input: { id: "M-01" },
      state: "result",
      output: { ok: true, item: item() },
    });

    expect(detail).toContain("Removed from memory.");
    expect(detail).not.toContain("undo");
  });
});

import { describe, expect, test } from "bun:test";
import type { Message } from "@/lib/store/session/types";
import {
  attachmentsOf,
  blocksOf,
  createdAtOf,
  legacyToUI,
  modelIdOf,
  sanitizeUIMessage,
  statusOf,
  textOf,
  toolBlockOfPart,
  uiToLegacy,
  usageOf,
  type ChatUIMessage,
} from "./message-adapter";

const message = (overrides: Partial<Message> = {}): Message => ({
  id: "m1",
  role: "assistant",
  parts: [{ type: "text", text: "hi" }],
  tokenUsage: { input: 3, output: 2 },
  createdAt: 100,
  modelId: "model-2",
  ...overrides,
});

const part = (value: Record<string, unknown>): ChatUIMessage["parts"][number] =>
  value as ChatUIMessage["parts"][number];

const uiParts = (...values: Record<string, unknown>[]): ChatUIMessage["parts"] =>
  values.map(part);

const uiMessage = (overrides: Partial<ChatUIMessage> = {}): ChatUIMessage => ({
  id: "u1",
  role: "assistant",
  parts: [],
  ...overrides,
});

describe("view functions", () => {
  test("textOf concatenates the text parts in order", () => {
    const message = uiMessage({
      parts: uiParts(
        { type: "text", text: "hel" },
        { type: "reasoning", text: "because" },
        { type: "text", text: "lo" },
      ),
    });
    expect(textOf(message)).toBe("hello");
  });

  test("textOf is empty without text parts", () => {
    expect(textOf(uiMessage())).toBe("");
  });

  test("blocksOf derives one renderer block per tool part, in order", () => {
    const message = uiMessage({
      parts: uiParts(
        { type: "text", text: "x" },
        {
          type: "tool-read_file",
          toolCallId: "c1",
          state: "output-available",
          input: { path: "a.txt" },
          output: { content: "ok" },
        },
        {
          type: "tool-write_file",
          toolCallId: "c2",
          state: "input-available",
          input: { path: "b.txt" },
        },
      ),
    });
    expect(blocksOf(message).map((block) => [block.id, block.state])).toEqual([
      ["c1", "result"],
      ["c2", "executing"],
    ]);
  });

  test("usageOf, statusOf, createdAtOf, and modelIdOf read metadata", () => {
    const empty = uiMessage();
    expect(usageOf(empty)).toEqual({ input: 0, output: 0 });
    expect(statusOf(empty)).toBeUndefined();
    expect(createdAtOf(empty)).toBeUndefined();
    expect(modelIdOf(empty)).toBeUndefined();

    const filled = uiMessage({
      metadata: {
        createdAt: 7,
        modelId: "model-2",
        status: "complete",
        usage: { input: 3, output: 2 },
      },
    });
    expect(usageOf(filled)).toEqual({ input: 3, output: 2 });
    expect(statusOf(filled)).toBe("complete");
    expect(createdAtOf(filled)).toBe(7);
    expect(modelIdOf(filled)).toBe("model-2");
  });

  test("attachmentsOf prefers metadata records over file parts", () => {
    const attachment = {
      id: "a1",
      name: "pic.png",
      mimeType: "image/png",
      size: 10,
      url: "/files/pic.png",
    };
    const withMetadata = uiMessage({
      parts: uiParts({
        type: "file",
        mediaType: "image/png",
        url: "https://x.dev/pic.png",
      }),
      metadata: { attachments: [attachment] },
    });
    expect(attachmentsOf(withMetadata)).toEqual([attachment]);
  });

  test("attachmentsOf rebuilds attachments from file parts", () => {
    const message = uiMessage({
      parts: uiParts({
        type: "file",
        mediaType: "image/png",
        filename: "pic.png",
        url: "https://x.dev/pic.png",
      }),
    });
    expect(attachmentsOf(message)).toEqual([
      {
        id: "u1-file-0",
        name: "pic.png",
        mimeType: "image/png",
        size: 0,
        url: "https://x.dev/pic.png",
      },
    ]);
  });
});

describe("toolBlockOfPart", () => {
  test("executing input-available", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-read_file",
        toolCallId: "c1",
        state: "input-available",
        input: { path: "a.txt" },
      }),
    );
    expect(block).toEqual({
      id: "c1",
      toolName: "read_file",
      input: { path: "a.txt" },
      state: "executing",
    });
  });

  test("streaming input keeps the partial input", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-read_file",
        toolCallId: "c1",
        state: "input-streaming",
        input: { path: "a" },
      }),
    );
    expect(block?.state).toBe("executing");
    expect(block?.input).toEqual({ path: "a" });
  });

  test("result", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-read_file",
        toolCallId: "c1",
        state: "output-available",
        input: { path: "a.txt" },
        output: { content: "ok" },
      }),
    );
    expect(block?.state).toBe("result");
    expect(block?.output).toEqual({ content: "ok" });
  });

  test("error", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-read_file",
        toolCallId: "c1",
        state: "output-error",
        input: { path: "a.txt" },
        errorText: "nope",
      }),
    );
    expect(block?.state).toBe("error");
    expect(block?.output).toBe("nope");
  });

  test("denied", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-write_file",
        toolCallId: "c1",
        state: "output-denied",
        input: { path: "a.txt" },
        approval: { id: "a1", approved: false },
      }),
    );
    expect(block?.state).toBe("error");
    expect(block?.output).toBe("Tool call denied");
    expect(block?.approval).toEqual({
      id: "a1",
      status: "rejected",
      reason: undefined,
    });
  });

  test("approval-requested stays executing with the request attached", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-write_file",
        toolCallId: "c1",
        state: "approval-requested",
        input: { path: "a.txt" },
        approval: { id: "a1", requestReason: "writes a file" },
      }),
    );
    expect(block).toEqual({
      id: "c1",
      toolName: "write_file",
      input: { path: "a.txt" },
      state: "executing",
      approval: { id: "a1", status: "pending", reason: "writes a file" },
    });
  });

  test("approval-responded reports the decision", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-write_file",
        toolCallId: "c1",
        state: "approval-responded",
        input: { path: "a.txt" },
        approval: { id: "a1", approved: true },
      }),
    );
    expect(block?.approval).toMatchObject({ id: "a1", status: "approved" });
  });

  test("dynamic tool parts resolve their name", () => {
    const block = toolBlockOfPart(
      part({
        type: "dynamic-tool",
        toolName: "mcp_thing",
        toolCallId: "c2",
        state: "input-available",
        input: { x: 1 },
      }),
    );
    expect(block?.toolName).toBe("mcp_thing");
  });

  test("unknown parts are ignored", () => {
    expect(toolBlockOfPart(part({ type: "text", text: "hi" }))).toBeNull();
    expect(toolBlockOfPart(part({ type: "step-start" }))).toBeNull();
  });

  test("a tool part awaiting its result is still executing", () => {
    const block = toolBlockOfPart(
      part({
        type: "tool-done",
        toolCallId: "c3",
        state: "input-available",
        input: { summary: "done" },
      }),
    );
    expect(block).toMatchObject({ state: "executing" });
  });
});

describe("legacyToUI", () => {
  test("keeps ids, text, reasoning, and metadata", () => {
    const ui = legacyToUI(
      message({
        parts: [
          { type: "text", text: "a" },
          { type: "reasoning", text: "b" },
        ],
      }),
    );
    expect(ui.id).toBe("m1");
    expect(ui.role).toBe("assistant");
    expect(ui.parts.map((p) => p.type)).toEqual(["text", "reasoning"]);
    expect(ui.metadata).toEqual({
      createdAt: 100,
      modelId: "model-2",
      status: undefined,
      usage: { input: 3, output: 2 },
    });
  });

  test("normalizes a cut-off in-flight status", () => {
    expect(legacyToUI(message({ status: "streaming" })).metadata?.status).toBe(
      "complete",
    );
    expect(legacyToUI(message({ status: "thinking" })).metadata?.status).toBe(
      "complete",
    );
  });

  test("migrates the legacy reasoning string into a part", () => {    const ui = legacyToUI(
      message({
        parts: [{ type: "text", text: "answer" }],
        reasoning: "because",
      }),
    );
    expect(ui.parts.map((part) => part.type)).toEqual(["reasoning", "text"]);
  });

  test("falls back to the legacy toolCalls field when there are no parts", () => {
    const ui = legacyToUI(
      message({
        parts: [],
        toolCalls: [
          {
            id: "c1",
            toolName: "read_file",
            input: { path: "a.txt" },
            state: "result",
            output: { content: "ok" },
          },
        ],
      }),
    );
    expect(ui.parts[0]).toMatchObject({
      type: "tool-read_file",
      state: "output-available",
    });
  });

  test("canonicalises renamed tool names", () => {
    const ui = legacyToUI(
      message({
        parts: [
          {
            type: "tool-call",
            id: "c1",
            toolName: "exa_search",
            input: { query: "x" },
            state: "result",
            output: { results: [] },
          },
        ],
      }),
    );
    expect(ui.parts[0]).toMatchObject({
      type: "tool-web_search",
      toolCallId: "c1",
      state: "output-available",
    });
  });

  test("strips a stuck executing tool part", () => {
    const ui = legacyToUI(
      message({
        parts: [
          { type: "text", text: "before" },
          {
            type: "tool-call",
            id: "c1",
            toolName: "read_file",
            input: { path: "a.txt" },
            state: "executing",
          },
        ],
      }),
    );
    expect(ui.parts.map((p) => p.type)).toEqual(["text"]);
  });

  test("keeps an in-flight call for the render bridge", () => {
    const ui = legacyToUI(
      message({
        parts: [
          {
            type: "tool-call",
            id: "c1",
            toolName: "read_file",
            input: { path: "a.txt" },
            state: "executing",
          },
        ],
      }),
      { keepPartialTools: true },
    );
    expect(ui.parts).toEqual([
      {
        type: "tool-read_file",
        toolCallId: "c1",
        input: { path: "a.txt" },
        state: "input-available",
      },
    ]);
  });

  test("keeps a pending approval through the persistence boundary", () => {
    const ui = legacyToUI(
      message({
        parts: [
          {
            type: "tool-call",
            id: "c1",
            toolName: "write_file",
            input: { path: "a.txt" },
            state: "executing",
            approval: { id: "a1", status: "pending" },
          },
        ],
      }),
    );
    expect(ui.parts[0]).toMatchObject({
      type: "tool-write_file",
      state: "approval-requested",
      approval: { id: "a1" },
    });

    const back = uiToLegacy(ui);
    expect(back.parts[0]).toMatchObject({
      type: "tool-call",
      state: "executing",
      approval: { id: "a1", status: "pending" },
    });
  });

  test("sanitizing keeps a pending approval but drops a responded one", () => {
    const pending = {
      id: "a1",
      role: "assistant" as const,
      parts: [
        {
          type: "tool-write_file" as const,
          toolCallId: "c1",
          state: "approval-requested" as const,
          input: { path: "a.txt" },
          approval: { id: "a1" },
        },
      ],
    };
    expect(sanitizeUIMessage(pending).parts).toHaveLength(1);

    const responded = {
      ...pending,
      parts: [
        {
          ...pending.parts[0],
          state: "approval-responded" as const,
          approval: { id: "a1", approved: true },
        },
      ],
    };
    expect(sanitizeUIMessage(responded).parts).toEqual([]);

    const staleStatus = {
      id: "a1",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "partial" }],
      metadata: { status: "streaming" as const },
    };
    expect(sanitizeUIMessage(staleStatus).metadata?.status).toBe("complete");
  });

  test("a finished signal call keeps its result", () => {
    const ui = legacyToUI(
      message({
        parts: [
          {
            type: "tool-call",
            id: "c1",
            toolName: "done",
            input: { summary: "finished" },
            state: "result",
            output: { summary: "finished" },
          },
        ],
      }),
    );
    expect(ui.parts[0]).toMatchObject({
      type: "tool-done",
      state: "output-available",
      output: { summary: "finished" },
    });

    expect(uiToLegacy(ui).parts[0]).toMatchObject({
      type: "tool-call",
      toolName: "done",
      state: "result",
      output: { summary: "finished" },
    });
  });

  test("a stored result with no output still replays with a defined value", () => {
    const ui = legacyToUI(
      message({
        parts: [
          {
            type: "tool-call",
            id: "c1",
            toolName: "done",
            input: { summary: "finished" },
            state: "result",
          },
        ],
      }),
    );
    expect(ui.parts[0]).toMatchObject({
      state: "output-available",
      output: null,
    });
  });

  test("preserves a legacy inline attachment as a data URL", () => {
    const ui = legacyToUI(
      message({
        role: "user",
        attachments: [
          {
            id: "a1",
            name: "pic.png",
            mimeType: "image/png",
            size: 3,
            url: "",
            base64: "abc",
          } as never,
        ],
      }),
    );

    expect(ui.parts).toContainEqual({
      type: "file",
      mediaType: "image/png",
      filename: "pic.png",
      url: "data:image/png;base64,abc",
    });
    expect(ui.metadata?.attachments).toBeUndefined();
    expect(uiToLegacy(ui).attachments?.[0].url).toBe(
      "data:image/png;base64,abc",
    );
  });

  test("turns attachments into file parts and keeps the display text", () => {
    const ui = legacyToUI(
      message({
        role: "user",
        parts: [{ type: "text", text: "what is this" }],
        attachments: [
          {
            id: "a1",
            name: "pic.png",
            mimeType: "image/png",
            size: 10,
            url: "/files/pic.png",
          },
        ],
      }),
      { text: "what is this\n\n[refs]" },
    );
    expect(ui.metadata?.displayText).toBe("what is this");
    expect(ui.parts).toEqual([
      { type: "text", text: "what is this\n\n[refs]", state: "done" },
      {
        type: "file",
        mediaType: "image/png",
        url: "https://pb.art.x1c.dev/files/pic.png",
      },
    ]);
  });
});

describe("uiToLegacy", () => {
  test("round-trips a completed tool call", () => {
    const ui = legacyToUI(
      message({
        parts: [
          {
            type: "tool-call",
            id: "c1",
            toolName: "read_file",
            input: { path: "a.txt" },
            state: "result",
            output: { content: "ok" },
          },
        ],
      }),
    );
    const back = uiToLegacy(ui);
    expect(back.parts[0]).toEqual({
      type: "tool-call",
      id: "c1",
      toolName: "read_file",
      input: { path: "a.txt" },
      state: "result",
      output: { content: "ok" },
    });
    expect(back.tokenUsage).toEqual({ input: 3, output: 2 });
  });

  test("restores the transcript copy from displayText", () => {
    const ui = legacyToUI(
      message({
        role: "user",
        parts: [{ type: "text", text: "body" }],
      }),
      { text: "body + journal context" },
    );
    const back = uiToLegacy(ui);
    expect(back.parts).toEqual([{ type: "text", text: "body" }]);
  });

  test("keeps attachments and refs from the persisted fallback", () => {
    const fallback = message({
      role: "user",
      attachments: [
        {
          id: "a1",
          name: "pic.png",
          mimeType: "image/png",
          size: 10,
          url: "/files/pic.png",
        },
      ],
      refs: [{ id: "r1", title: "Ref" }],
    });
    const back = uiToLegacy(legacyToUI(fallback), { fallback });
    expect(back.attachments).toEqual(fallback.attachments);
    expect(back.refs).toEqual(fallback.refs);
  });

  test("an empty message still has a text part", () => {
    const back = uiToLegacy({
      id: "x",
      role: "assistant",
      parts: [],
      metadata: { status: "error" },
    });
    expect(back.parts).toEqual([{ type: "text", text: " " }]);
    expect(back.status).toBe("error");
  });
});

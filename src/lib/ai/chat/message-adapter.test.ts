import { describe, expect, test } from "bun:test";
import {
  attachmentsOf,
  blocksOf,
  createdAtOf,
  recallEntriesOf,
  shardReceiptOf,
  shardRefsOf,
  withRecallReceipt,
  modelIdOf,
  sanitizeUIMessage,
  statusOf,
  textOf,
  toolBlockOfPart,
  usageOf,
  type ChatUIMessage,
} from "./message-adapter";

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

  test("shardRefsOf reads the receipt ids, empty when absent", () => {
    expect(shardRefsOf(uiMessage())).toEqual([]);
    expect(
      shardRefsOf(uiMessage({ metadata: { shardRefs: ["M-02", "M-05"] } })),
    ).toEqual(["M-02", "M-05"]);
  });

  test("shardRefs survives a JSON reload", () => {
    const message = uiMessage({ metadata: { shardRefs: ["M-02"] } });
    const reloaded = sanitizeUIMessage(
      JSON.parse(JSON.stringify(message)) as ChatUIMessage,
    );
    expect(shardRefsOf(reloaded)).toEqual(["M-02"]);
  });

  test("legacy memoryRefs and memoryReceipt are read when the new fields are absent", () => {
    const receipt = [
      {
        id: "M-02",
        kind: "fact" as const,
        statement: "Lives in Kyoto.",
      },
    ];
    const legacy = uiMessage({
      metadata: { memoryRefs: ["M-02"], memoryReceipt: receipt },
    });
    expect(shardRefsOf(legacy)).toEqual(["M-02"]);
    expect(shardReceiptOf(legacy)).toEqual(receipt);

    const both = uiMessage({
      metadata: {
        shardRefs: ["M-03"],
        shardReceipt: [{ id: "M-03", kind: "fact", statement: "Prefers trains." }],
        memoryRefs: ["M-02"],
        memoryReceipt: receipt,
      },
    });
    expect(shardRefsOf(both)).toEqual(["M-03"]);
    expect(shardReceiptOf(both)?.[0]?.statement).toBe("Prefers trains.");
  });

  test("recallEntriesOf collects shards returned by search and read lookups", () => {
    const shard = {
      id: "M-01",
      kind: "fact",
      statement: "My birthday is April 16, 2001.",
      source: { sessionId: "s-1" },
    };
    const message = uiMessage({
      parts: uiParts(
        {
          type: "tool-shard_search",
          toolCallId: "c1",
          state: "output-available",
          input: { query: "age birthday born" },
          output: { items: [shard], count: 1 },
        },
        {
          type: "tool-shard_read",
          toolCallId: "c2",
          state: "output-available",
          input: { id: "M-01" },
          output: { found: true, item: shard },
        },
        {
          type: "tool-shard_search",
          toolCallId: "c3",
          state: "output-available",
          input: {},
          output: { items: [], count: 0 },
        },
      ),
    });

    expect(recallEntriesOf(message)).toEqual([
      {
        id: "M-01",
        kind: "fact",
        statement: "My birthday is April 16, 2001.",
        source: { sessionId: "s-1" },
      },
    ]);
  });

  test("withRecallReceipt merges lookup shards with the prompt receipt once", () => {
    const injected = {
      id: "M-01",
      kind: "fact" as const,
      statement: "Lives in Kyoto.",
    };
    const lookedUp = {
      id: "M-02",
      kind: "preference" as const,
      statement: "Prefers trains.",
    };
    const message = uiMessage({
      metadata: { shardReceipt: [injected], shardRefs: ["M-01"] },
      parts: uiParts({
        type: "tool-shard_search",
        toolCallId: "c1",
        state: "output-available",
        input: { query: "trains" },
        output: { items: [injected, lookedUp], count: 2 },
      }),
    });

    const merged = withRecallReceipt(message);
    expect(merged.metadata?.shardReceipt).toEqual([injected, lookedUp]);
    expect(merged.metadata?.shardRefs).toEqual(["M-01", "M-02"]);
  });

  test("a pending legacy memory approval resumes under the shard name", () => {
    const message = uiMessage({
      parts: uiParts({
        type: "tool-memory_forget",
        toolCallId: "c1",
        state: "approval-requested",
        input: { id: "M-01" },
        approval: { id: "approval-1" },
      }),
    });

    const migrated = sanitizeUIMessage(message);
    const part = migrated.parts[0] as {
      type: string;
      approval?: { id: string };
      state: string;
    };
    expect(part.type).toBe("tool-shard_forget");
    expect(part.state).toBe("approval-requested");
    expect(part.approval?.id).toBe("approval-1");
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

describe("sanitizeUIMessage", () => {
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
});

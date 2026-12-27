import { describe, expect, test } from "bun:test";
import {
  attachmentsOf,
  blocksOf,
  createdAtOf,
  recalledShardsOf,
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

  test("legacy memory metadata is ignored without crashing", () => {
    const legacy = uiMessage({
      metadata: {
        shardRefs: ["M-02"],
        shardReceipt: [
          { id: "M-02", kind: "fact", statement: "Lives in Kyoto." },
        ],
        memoryRefs: ["M-03"],
        memoryReceipt: [
          { id: "M-03", kind: "fact", statement: "Prefers trains." },
        ],
        memory: {
          enabled: true,
          prompt: "# MEMORY\n- [M-02][fact] Lives in Kyoto.",
          refs: ["M-02"],
          coreIds: [],
          receipt: [],
          writes: true,
        },
      },
      parts: uiParts({ type: "text", text: "hello" }),
    });
    const reloaded = sanitizeUIMessage(
      JSON.parse(JSON.stringify(legacy)) as ChatUIMessage,
    );
    expect(textOf(reloaded)).toBe("hello");
    expect(recalledShardsOf(reloaded)).toEqual([]);
  });

  test("recalledShardsOf collects shards returned by search and read lookups", () => {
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

    expect(recalledShardsOf(message)).toEqual([
      {
        id: "M-01",
        kind: "fact",
        statement: "My birthday is April 16, 2001.",
        source: { sessionId: "s-1" },
      },
    ]);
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
  test("normalizes a legacy raw Exa web_search output", () => {
    const message = uiMessage({
      parts: uiParts({
        type: "tool-web_search",
        toolCallId: "c1",
        state: "output-available",
        input: { query: "emmental light calories", numResults: 6 },
        output: {
          costDollars: { search: { neural: 0.007 }, total: 0.007 },
          results: [
            {
              id: "https://example.com/a",
              title: "Emmental Light",
              url: "https://example.com/a",
              highlights: ["250 kcal", "29 g protein"],
              text: "",
            },
            {
              id: "https://example.com/b",
              title: "Emmental",
              url: "https://example.com/b",
              publishedDate: "2026-03-27",
              author: "Example",
              text: "Ground truth",
            },
          ],
        },
      }),
    });

    const sanitized = sanitizeUIMessage(message);
    expect(sanitized.parts[0]).toMatchObject({
      state: "output-available",
      output: {
        query: "emmental light calories",
        results: [
          {
            title: "Emmental Light",
            url: "https://example.com/a",
            publishedDate: null,
            author: null,
            text: "250 kcal\n\n29 g protein",
          },
          {
            title: "Emmental",
            url: "https://example.com/b",
            publishedDate: "2026-03-27",
            author: "Example",
            text: "Ground truth",
          },
        ],
      },
    });
  });

  test("normalizes legacy normalized and composio news outputs", () => {
    const legacy = uiMessage({
      parts: uiParts(
        {
          type: "tool-web_search",
          toolCallId: "c1",
          state: "output-available",
          input: { query: "first" },
          output: {
            results: [
              {
                title: "A",
                url: "https://a.test",
                summary: "A summary",
                publishedDate: "2026-01-01",
              },
            ],
          },
        },
        {
          type: "tool-news_search",
          toolCallId: "c2",
          state: "output-available",
          input: { query: "second" },
          output: {
            data: {
              news_results: [
                {
                  title: "B",
                  link: "https://b.test",
                  source: "Wire",
                  date: "2026-02-02",
                  snippet: "B snippet",
                },
              ],
            },
            error: null,
            successful: true,
            logId: "l1",
          },
        },
        {
          type: "tool-fetch_page",
          toolCallId: "c3",
          state: "output-available",
          input: { urls: ["https://c.test"] },
          output: {
            results: [{ title: "C", url: "https://c.test", text: "C body" }],
          },
        },
      ),
    });

    const sanitized = sanitizeUIMessage(legacy);
    const outputs = sanitized.parts.map(
      (part) => (part as { output?: unknown }).output,
    );
    expect(outputs).toEqual([
      {
        query: "first",
        results: [
          {
            title: "A",
            url: "https://a.test",
            publishedDate: "2026-01-01",
            author: null,
            text: "A summary",
          },
        ],
      },
      {
        query: "second",
        results: [
          {
            title: "B",
            url: "https://b.test",
            publishedDate: "2026-02-02",
            author: "Wire",
            text: "B snippet",
          },
        ],
      },
      {
        urls: ["https://c.test"],
        results: [
          {
            title: "C",
            url: "https://c.test",
            publishedDate: null,
            author: null,
            text: "C body",
          },
        ],
      },
    ]);
  });

  test("a sanitized legacy search part passes history validation", async () => {
    const { validateUIMessages } = await import("ai");
    const { searchTools } = await import("@/lib/ai/tools/exa");
    const message = sanitizeUIMessage(
      uiMessage({
        parts: uiParts(
          {
            type: "tool-web_search",
            toolCallId: "c1",
            state: "output-available",
            input: { query: "emmental" },
            output: {
              costDollars: { total: 0.007 },
              results: [{ title: "A", url: "https://a.test" }],
            },
          },
          {
            type: "tool-fetch_page",
            toolCallId: "c2",
            state: "output-available",
            input: { urls: ["https://b.test"] },
            output: { results: [{ title: "B", url: "https://b.test" }] },
          },
        ),
      }),
    );

    await expect(
      validateUIMessages({
        messages: [message],
        tools: searchTools(),
      }),
    ).resolves.toBeDefined();
  });

  test("leaves a current search output untouched", () => {
    const part = {
      type: "tool-web_search",
      toolCallId: "c1",
      state: "output-available",
      input: { query: "current" },
      output: {
        query: "current",
        results: [
          {
            title: "A",
            url: "https://a.test",
            publishedDate: null,
            author: null,
            text: "ok",
          },
        ],
      },
    };
    const message = uiMessage({ parts: [part as ChatUIMessage["parts"][number]] });
    const sanitized = sanitizeUIMessage(message);
    expect(sanitized).toBe(message);
    expect(sanitized.parts[0]).toBe(part);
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
});

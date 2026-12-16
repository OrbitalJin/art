import { describe, expect, test } from "bun:test";
import type { Message } from "./types";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import {
  SESSION_FILE_VERSION,
  fromSessionFile,
  migrateSessionFiles,
  needsMigration,
  toStoredSession,
  uiMessagesOf,
  type SessionFile,
} from "./stored";
import { textOf, blocksOf, statusOf, usageOf } from "@/lib/ai/chat/message-adapter";

const legacyUser = (overrides: Partial<Message> = {}): Message => ({
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "hello" }],
  tokenUsage: { input: 0, output: 0 },
  createdAt: 10,
  ...overrides,
});

const legacyAssistant = (overrides: Partial<Message> = {}): Message => ({
  id: "a1",
  role: "assistant",
  parts: [{ type: "text", text: "hi" }],
  status: "complete",
  modelId: "model-2",
  tokenUsage: { input: 3, output: 2 },
  createdAt: 20,
  ...overrides,
});

const uiUser = (
  overrides: Partial<ChatUIMessage> = {},
): ChatUIMessage => ({
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "hello", state: "done" }],
  metadata: { createdAt: 10, displayText: "hello" },
  ...overrides,
});

const uiAssistant = (
  overrides: Partial<ChatUIMessage> = {},
): ChatUIMessage => ({
  id: "a1",
  role: "assistant",
  parts: [{ type: "text", text: "hi", state: "done" }],
  metadata: {
    createdAt: 20,
    modelId: "model-2",
    status: "complete",
    usage: { input: 3, output: 2 },
  },
  ...overrides,
});

const uiSession = (messages: ChatUIMessage[]) => ({ messages });

/** What a real reload sees: write, serialize, parse, read. */
const reload = (data: { messages: ChatUIMessage[] }) => {
  const file = JSON.parse(JSON.stringify(toStoredSession(data))) as SessionFile;
  return { file, read: fromSessionFile(file) };
};

describe("stored session", () => {
  test("asks for a rewrite only for older files", () => {
    expect(needsMigration({ messages: [] })).toBe(true);
    expect(
      needsMigration({ version: SESSION_FILE_VERSION, messages: [] }),
    ).toBe(false);
    expect(
      needsMigration({ version: SESSION_FILE_VERSION + 1, messages: [] }),
    ).toBe(false);
  });

  test("writes the UI message shape with ids intact", () => {
    const file = toStoredSession(
      uiSession([
        uiUser(),
        uiAssistant({
          parts: [
            { type: "text", text: "done", state: "done" },
            {
              type: "tool-read_file",
              toolCallId: "t1",
              state: "output-available",
              input: { path: "a.txt" },
              output: { content: "ok" },
            },
          ],
        }),
      ]),
    );

    expect(file.version).toBe(SESSION_FILE_VERSION);
    expect(file.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(file.messages[1].parts[1]).toMatchObject({
      type: "tool-read_file",
      state: "output-available",
    });
  });

  test("strips a stuck partial tool part on write", () => {
    const file = toStoredSession(
      uiSession([
        uiAssistant({
          parts: [
            { type: "text", text: "working", state: "done" },
            {
              type: "tool-read_file",
              toolCallId: "t1",
              state: "input-available",
              input: { path: "a.txt" },
            },
          ],
        }),
      ]),
    );

    expect(file.messages[0].parts.map((p) => p.type)).toEqual(["text"]);
  });

  test("keeps ids, status, and usage across a reload", () => {
    const { read } = reload(uiSession([uiUser(), uiAssistant()]));

    expect(read.migrated).toBe(false);
    expect(read.data.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(read.data.messages[1].metadata).toMatchObject({
      status: "complete",
      modelId: "model-2",
      usage: { input: 3, output: 2 },
      createdAt: 20,
    });
  });

  test("migrates the old shape and reports it once", () => {
    const result = fromSessionFile({
      messages: [legacyUser(), legacyAssistant()],
    });

    expect(result.migrated).toBe(true);
    expect(result.data.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(result.data.messages[1].parts).toEqual([
      { type: "text", text: "hi", state: "done" },
    ]);
    // It renders unchanged: the view helpers read the converted message.
    expect(textOf(result.data.messages[0])).toBe("hello");
    expect(textOf(result.data.messages[1])).toBe("hi");
  });

  test("reads a v2 file without converting it", () => {
    const message = uiAssistant({
      parts: [
        { type: "text", text: "done", state: "done" },
        {
          type: "tool-read_file",
          toolCallId: "t1",
          state: "output-available",
          input: { path: "a.txt" },
          output: { content: "ok" },
        },
      ],
    });
    const [read] = uiMessagesOf({
      version: SESSION_FILE_VERSION,
      messages: [message],
    });

    // Same object, not a rebuilt equivalent: no conversion ran on read.
    expect(read).toBe(message);
    expect(blocksOf(read)).toEqual([
      {
        id: "t1",
        toolName: "read_file",
        input: { path: "a.txt" },
        state: "result",
        output: { content: "ok" },
      },
    ]);
  });

  test("keeps refs and attachments in metadata and out of the text", () => {
    const attachment = {
      id: "f1",
      name: "pic.png",
      mimeType: "image/png",
      size: 12,
      url: "/files/pic.png",
    };
    const refs = [{ id: "r1", title: "Note" }];
    const { file, read } = reload(
      uiSession([
        uiUser({
          parts: [
            { type: "text", text: "hello", state: "done" },
            {
              type: "file",
              mediaType: "image/png",
              url: "https://pb.art.x1c.dev/files/pic.png",
            },
          ],
          metadata: {
            createdAt: 10,
            displayText: "hello",
            refs,
            attachments: [attachment],
          },
        }),
      ]),
    );

    expect(file.messages[0].metadata).toMatchObject({
      displayText: "hello",
      refs,
      attachments: [attachment],
    });
    expect(file.messages[0].parts).toContainEqual({
      type: "file",
      mediaType: "image/png",
      url: "https://pb.art.x1c.dev/files/pic.png",
    });
    expect(read.data.messages[0].metadata?.refs).toEqual(refs);
    expect(read.data.messages[0].metadata?.attachments).toEqual([attachment]);
  });

  test("an exported v2 session imports back with everything intact", () => {
    const attachment = {
      id: "f1",
      name: "pic.png",
      mimeType: "image/png",
      size: 12,
      url: "/files/pic.png",
    };
    const refs = [{ id: "r1", title: "Note" }];
    const transcript = [
      uiUser({
        parts: [
          { type: "text", text: "hello", state: "done" },
          {
            type: "file",
            mediaType: "image/png",
            url: "https://pb.art.x1c.dev/files/pic.png",
          },
        ],
        metadata: {
          createdAt: 10,
          displayText: "hello",
          refs,
          attachments: [attachment],
        },
      }),
      uiAssistant({
        parts: [
          { type: "text", text: "done", state: "done" },
          {
            type: "tool-read_file",
            toolCallId: "t1",
            state: "output-available",
            input: { path: "a.txt" },
            output: { content: "ok" },
          },
        ],
      }),
    ];

    // Export writes the current file shape; import reads it with the same
    // reader, so this is the transfer round trip without the file dialog.
    const exported = JSON.parse(
      JSON.stringify(toStoredSession({ messages: transcript })),
    ) as SessionFile;
    const imported = uiMessagesOf(exported);

    expect(imported.map((message) => message.id)).toEqual(["u1", "a1"]);
    expect(textOf(imported[0])).toBe("hello");
    expect(imported[0].metadata?.displayText).toBe("hello");
    expect(imported[0].metadata?.refs).toEqual(refs);
    expect(imported[0].metadata?.attachments).toEqual([attachment]);
    expect(blocksOf(imported[1])).toEqual([
      {
        id: "t1",
        toolName: "read_file",
        input: { path: "a.txt" },
        state: "result",
        output: { content: "ok" },
      },
    ]);
    expect(usageOf(imported[1])).toEqual({ input: 3, output: 2 });
    expect(statusOf(imported[1])).toBe("complete");
  });

  test("keeps a pending approval across a reload", () => {
    const { file, read } = reload(
      uiSession([
        uiUser(),
        uiAssistant({
          parts: [
            {
              type: "tool-write_file",
              toolCallId: "t1",
              state: "approval-requested",
              input: { path: "a.txt" },
              approval: { id: "a1" },
            },
          ],
        }),
      ]),
    );

    expect(file.messages[1].parts[0]).toMatchObject({
      type: "tool-write_file",
      state: "approval-requested",
      approval: { id: "a1" },
    });
    expect(read.data.messages[1].parts[0]).toMatchObject({
      type: "tool-write_file",
      state: "approval-requested",
      approval: { id: "a1" },
    });
  });

  test("sanitizes a stored file with a partial tool", () => {
    const result = fromSessionFile({
      version: SESSION_FILE_VERSION,
      messages: [
        {
          id: "a1",
          role: "assistant",
          parts: [
            { type: "text", text: "working" },
            {
              type: "tool-read_file",
              toolCallId: "t1",
              state: "input-available",
              input: { path: "a.txt" },
            },
          ],
          metadata: { status: "complete" },
        },
      ],
    });

    expect(result.migrated).toBe(false);
    expect(result.data.messages[0].parts).toEqual([
      { type: "text", text: "working" },
    ]);
  });

  test("a migrated file is stable when written again", () => {
    const legacy = { messages: [legacyUser(), legacyAssistant()] };
    const first = toStoredSession(fromSessionFile(legacy).data);
    const second = toStoredSession(fromSessionFile(first).data);

    expect(second).toEqual(first);
  });

  test("the bulk pass migrates old files and leaves current ones", async () => {
    const files = new Map<string, SessionFile>([
      ["old", { messages: [legacyUser(), legacyAssistant()] }],
      ["new", toStoredSession(uiSession([uiUser()]))],
    ]);
    const writes: string[] = [];
    const progress: Array<[number, number]> = [];

    const result = await migrateSessionFiles(
      [...files.keys()],
      {
        read: async (id) => files.get(id) ?? null,
        write: async (id, data) => {
          writes.push(id);
          files.set(id, toStoredSession(data));
        },
      },
      (done, total) => progress.push([done, total]),
    );

    expect(result).toEqual({ migrated: 1, failed: 0 });
    expect(writes).toEqual(["old"]);
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ]);
    expect(files.get("old")?.messages.map((message) => message.id)).toEqual([
      "u1",
      "a1",
    ]);
  });

  test("one bad file keeps the boot marker from advancing", async () => {
    const files = new Map<string, SessionFile>([
      ["old", { messages: [legacyUser()] }],
    ]);
    const writes: string[] = [];
    const originalError = console.error;
    console.error = () => undefined;

    try {
      const result = await migrateSessionFiles(["bad", "old"], {
        read: async (id) => {
          if (id === "bad") throw new Error("unreadable");
          return files.get(id) ?? null;
        },
        write: async (id, data) => {
          writes.push(id);
          files.set(id, toStoredSession(data));
        },
      });

      expect(result).toEqual({ migrated: 1, failed: 1 });
      expect(writes).toEqual(["old"]);
    } finally {
      console.error = originalError;
    }
  });
});

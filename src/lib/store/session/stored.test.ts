import { describe, expect, test } from "bun:test";
import type { Message, SessionData } from "./types";
import {
  SESSION_FILE_VERSION,
  fromSessionFile,
  migrateSessionFiles,
  needsMigration,
  toStoredSession,
  type SessionFile,
} from "./stored";

const user = (overrides: Partial<Message> = {}): Message => ({
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "hello" }],
  tokenUsage: { input: 0, output: 0 },
  createdAt: 10,
  ...overrides,
});

const assistant = (overrides: Partial<Message> = {}): Message => ({
  id: "a1",
  role: "assistant",
  parts: [{ type: "text", text: "hi" }],
  status: "complete",
  modelId: "model-2",
  tokenUsage: { input: 3, output: 2 },
  createdAt: 20,
  ...overrides,
});

const session = (messages: Message[]): SessionData => ({ messages });

/** What a real reload sees: write, serialize, parse, read. */
const reload = (data: SessionData) => {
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
      session([
        user(),
        assistant({
          parts: [
            { type: "text", text: "done" },
            {
              type: "tool-call",
              id: "t1",
              toolName: "read_file",
              input: { path: "a.txt" },
              state: "result",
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
      session([
        assistant({
          parts: [
            { type: "text", text: "working" },
            {
              type: "tool-call",
              id: "t1",
              toolName: "read_file",
              input: { path: "a.txt" },
              state: "executing",
            },
          ],
        }),
      ]),
    );

    expect(file.messages[0].parts.map((p) => p.type)).toEqual(["text"]);
  });

  test("keeps ids, status, and usage across a reload", () => {
    const { read } = reload(session([user(), assistant()]));

    expect(read.migrated).toBe(false);
    expect(read.data.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(read.data.messages[1]).toMatchObject({
      status: "complete",
      modelId: "model-2",
      tokenUsage: { input: 3, output: 2 },
      createdAt: 20,
    });
  });

  test("migrates the old shape and reports it once", () => {
    const result = fromSessionFile({
      messages: [user(), assistant()],
    });

    expect(result.migrated).toBe(true);
    expect(result.data.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(result.data.messages[1].parts).toEqual([
      { type: "text", text: "hi" },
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
      session([user({ refs, attachments: [attachment] })]),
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
    expect(read.data.messages[0].refs).toEqual(refs);
    expect(read.data.messages[0].attachments).toEqual([attachment]);
    expect(read.data.messages[0].parts).toEqual([
      { type: "text", text: "hello" },
    ]);
  });

  test("keeps a pending approval across a reload", () => {
    const { file, read } = reload(
      session([
        user(),
        assistant({
          parts: [
            {
              type: "tool-call",
              id: "t1",
              toolName: "write_file",
              input: { path: "a.txt" },
              state: "executing",
              approval: { id: "a1", status: "pending" },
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
      type: "tool-call",
      state: "executing",
      approval: { id: "a1", status: "pending" },
    });
  });

  test("sanitizes a stored file with a partial tool", () => {    const result = fromSessionFile({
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
    const legacy = session([user(), assistant()]);
    const first = toStoredSession(fromSessionFile(legacy).data);
    const second = toStoredSession(fromSessionFile(first).data);

    expect(second).toEqual(first);
  });

  test("the bulk pass migrates old files and leaves current ones", async () => {
    const files = new Map<string, SessionFile>([
      ["old", { messages: [user(), assistant()] }],
      ["new", toStoredSession(session([user()]))],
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

  test("one bad file does not stop the bulk pass", async () => {
    const files = new Map<string, SessionFile>([
      ["old", { messages: [user()] }],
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

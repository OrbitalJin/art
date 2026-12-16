import { describe, expect, test } from "bun:test";
import {
  blocksOf,
  statusOf,
  textOf,
  usageOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import {
  SESSION_FILE_VERSION,
  fromSessionFile,
  toStoredSession,
  uiMessagesOf,
  type StoredSessionData,
} from "./stored";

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
  const file = JSON.parse(
    JSON.stringify(toStoredSession(data)),
  ) as StoredSessionData;
  return { file, read: fromSessionFile(file) };
};

describe("stored session", () => {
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

    expect(read.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(read.messages[1].metadata).toMatchObject({
      status: "complete",
      modelId: "model-2",
      usage: { input: 3, output: 2 },
      createdAt: 20,
    });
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
    expect(read.messages[0].metadata?.refs).toEqual(refs);
    expect(read.messages[0].metadata?.attachments).toEqual([attachment]);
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
    ) as StoredSessionData;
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
    expect(read.messages[1].parts[0]).toMatchObject({
      type: "tool-write_file",
      state: "approval-requested",
      approval: { id: "a1" },
    });
  });

  test("sanitizes a stored file with a partial tool", () => {
    const read = fromSessionFile({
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

    expect(read.messages[0].parts).toEqual([
      { type: "text", text: "working" },
    ]);
  });
});

import { describe, expect, test } from "bun:test";
import {
  blocksOf,
  textOf,
  type ChatUIMessage,
  type LegacyMessage,
} from "@/lib/ai/chat/message-adapter";
import { readSessionFile } from "./session";

const META = { id: "s1", title: "Session", createdAt: 1, updatedAt: 2 };

const legacyUser = (): LegacyMessage => ({
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "hello" }],
  tokenUsage: { input: 0, output: 0 },
  createdAt: 10,
});

const legacyAssistant = (): LegacyMessage => ({
  id: "a1",
  role: "assistant",
  parts: [{ type: "text", text: "hi" }],
  status: "complete",
  modelId: "model-2",
  tokenUsage: { input: 3, output: 2 },
  createdAt: 20,
});

const uiUser = (): ChatUIMessage => ({
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "hello", state: "done" }],
  // createdAt lives on metadata in the UI shape; the legacy reader would lose
  // it, so it is the tell that a v2 file was used as-is rather than converted.
  metadata: { createdAt: 10, displayText: "hello" },
});

const uiAssistant = (): ChatUIMessage => ({
  id: "a1",
  role: "assistant",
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
  metadata: {
    createdAt: 20,
    modelId: "model-2",
    status: "complete",
    usage: { input: 3, output: 2 },
  },
});

/** A file as export writes it: format + envelope version + data.meta/session. */
const envelope = (file: {
  version?: number;
  sessionVersion?: number;
  messages: unknown[];
}): string =>
  JSON.stringify({
    format: "art.session",
    ...(file.version === undefined ? {} : { version: file.version }),
    data: {
      meta: META,
      session: {
        ...(file.sessionVersion === undefined
          ? {}
          : { version: file.sessionVersion }),
        messages: file.messages,
      },
    },
  });

const reSerialize = (text: string): string => JSON.stringify(JSON.parse(text));

const expectConverted = (text: string): void => {
  const { meta, session } = readSessionFile(text);
  expect(meta).toEqual(META);
  expect(session.messages.map((message) => message.id)).toEqual(["u1", "a1"]);
  expect(textOf(session.messages[0])).toBe("hello");
  expect(textOf(session.messages[1])).toBe("hi");
  // Converted from the legacy shape, so createdAt came from the message body.
  expect(session.messages[0].metadata?.createdAt).toBe(10);
  expect(session.messages[1].metadata?.status).toBe("complete");
};

describe("readSessionFile", () => {
  test("envelope v1: converts the legacy message shape", () => {
    expectConverted(
      envelope({
        version: 1,
        messages: [legacyUser(), legacyAssistant()],
      }),
    );
  });

  test("envelope v2: keeps the UI messages as written", () => {
    const { session } = readSessionFile(
      envelope({
        version: 2,
        messages: [uiUser(), uiAssistant()],
      }),
    );

    expect(session.messages[0].metadata?.createdAt).toBe(10);
    expect(blocksOf(session.messages[1])).toEqual([
      {
        id: "t1",
        toolName: "read_file",
        input: { path: "a.txt" },
        state: "result",
        output: { content: "ok" },
      },
    ]);
  });

  test("session.version: 2 without an envelope version: keeps UI messages", () => {
    const { session } = readSessionFile(
      envelope({
        sessionVersion: 2,
        messages: [uiUser(), uiAssistant()],
      }),
    );

    expect(session.messages[0].metadata?.createdAt).toBe(10);
    expect(blocksOf(session.messages[1])[0]?.state).toBe("result");
  });

  test("re-serialized v1: still converts after a JSON round-trip", () => {
    expectConverted(
      reSerialize(
        envelope({
          version: 1,
          messages: [legacyUser(), legacyAssistant()],
        }),
      ),
    );
  });
});

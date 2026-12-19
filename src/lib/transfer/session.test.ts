import { describe, expect, test } from "bun:test";
import { blocksOf, type ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { readGroups, readSessionFile } from "./session";

const META = { id: "s1", title: "Session", createdAt: 1, updatedAt: 2 };

const uiUser = (): ChatUIMessage => ({
  id: "u1",
  role: "user",
  parts: [{ type: "text", text: "hello", state: "done" }],
  // createdAt lives on metadata in the UI shape.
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

describe("readGroups", () => {
  test("legacy memory enabled/undefined imports as on", () => {
    expect(readGroups({}, true).memory).toBe(true);
    expect(readGroups(undefined, true).memory).toBe(true);
  });

  test("a legacy private session imports as off", () => {
    expect(readGroups({}, false).memory).toBe(false);
  });

  test("a stored memory group wins over the legacy flag", () => {
    expect(readGroups({ memory: false }, true).memory).toBe(false);
    expect(readGroups({ memory: true }, false).memory).toBe(true);
  });
});

describe("readSessionFile", () => {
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
});

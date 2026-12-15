import { describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  simulateReadableStream,
  type ChatTransport,
  type UIMessageChunk,
} from "ai";
import { uiToLegacy, type ChatUIMessage } from "./message-adapter";

const transport = (chunks: UIMessageChunk[]): ChatTransport<ChatUIMessage> => ({
  sendMessages: async () =>
    simulateReadableStream({
      chunks,
      initialDelayInMs: 0,
      chunkDelayInMs: 0,
    }) as unknown as ReadableStream<UIMessageChunk>,
  reconnectToStream: async () => null,
});

const sequencedTransport = (
  streams: UIMessageChunk[][],
): ChatTransport<ChatUIMessage> => ({
  sendMessages: async () => {
    const chunks = streams.shift();
    if (!chunks) throw new Error("no scripted stream left");
    return simulateReadableStream({
      chunks,
      initialDelayInMs: 0,
      chunkDelayInMs: 0,
    }) as unknown as ReadableStream<UIMessageChunk>;
  },
  reconnectToStream: async () => null,
});

const makeChat = (chunks: UIMessageChunk[]) =>
  new Chat<ChatUIMessage>({
    id: "seam",
    transport: transport(chunks),
  });

const lastAssistant = (chat: Chat<ChatUIMessage>) =>
  [...chat.messages].reverse().find((message) => message.role === "assistant")!;

describe("Chat seam", () => {
  test("renders streamed text through the adapter", async () => {
    const chat = makeChat([
      { type: "start" },
      { type: "start-step" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "hel" },
      { type: "text-delta", id: "t1", delta: "lo" },
      { type: "text-end", id: "t1" },
      { type: "finish-step" },
      { type: "finish" },
    ]);

    await chat.sendMessage({ text: "hi" });

    const legacy = uiToLegacy(lastAssistant(chat));
    expect(legacy.role).toBe("assistant");
    expect(legacy.parts).toEqual([{ type: "text", text: "hello" }]);
  });

  test("renders a completed tool call", async () => {
    const chat = makeChat([
      { type: "start" },
      { type: "start-step" },
      {
        type: "tool-input-available",
        toolCallId: "c1",
        toolName: "read_file",
        input: { path: "a.txt" },
      },
      {
        type: "tool-output-available",
        toolCallId: "c1",
        output: { content: "ok" },
      },
      { type: "finish-step" },
      { type: "finish" },
    ]);

    await chat.sendMessage({ text: "read a" });

    const legacy = uiToLegacy(lastAssistant(chat));
    expect(legacy.parts[0]).toEqual({
      type: "tool-call",
      id: "c1",
      toolName: "read_file",
      input: { path: "a.txt" },
      state: "result",
      output: { content: "ok" },
    });
  });

  test("an approval request stays a pending executing tool", async () => {
    const chat = makeChat([
      { type: "start" },
      { type: "start-step" },
      {
        type: "tool-input-available",
        toolCallId: "c1",
        toolName: "write_file",
        input: { path: "a.txt" },
      },
      { type: "tool-approval-request", approvalId: "a1", toolCallId: "c1" },
      { type: "finish-step" },
      { type: "finish" },
    ]);

    await chat.sendMessage({ text: "write a" });

    const part = lastAssistant(chat).parts.find(
      (candidate) => candidate.type === "tool-write_file",
    );
    expect(part).toMatchObject({ state: "approval-requested" });

    const legacy = uiToLegacy(lastAssistant(chat));
    expect(legacy.parts[0]).toMatchObject({
      type: "tool-call",
      toolName: "write_file",
      state: "executing",
      approval: { id: "a1", status: "pending" },
    });
  });

  test("a denied tool becomes an error row", async () => {
    const chat = makeChat([
      { type: "start" },
      { type: "start-step" },
      {
        type: "tool-input-available",
        toolCallId: "c1",
        toolName: "write_file",
        input: { path: "a.txt" },
      },
      { type: "tool-approval-request", approvalId: "a1", toolCallId: "c1" },
      { type: "tool-output-denied", toolCallId: "c1" },
      { type: "finish-step" },
      { type: "finish" },
    ]);

    await chat.sendMessage({ text: "write a" });

    const legacy = uiToLegacy(lastAssistant(chat));
    expect(legacy.parts[0]).toMatchObject({
      type: "tool-call",
      state: "error",
      output: "Tool call denied",
      approval: { id: "a1", status: "rejected" },
    });
  });

  const approvalStream = (): UIMessageChunk[] => [
    { type: "start" },
    { type: "start-step" },
    {
      type: "tool-input-available",
      toolCallId: "c1",
      toolName: "write_file",
      input: { path: "a.txt" },
    },
    { type: "tool-approval-request", approvalId: "a1", toolCallId: "c1" },
    { type: "finish-step" },
    { type: "finish" },
  ];

  const completionStream = (): UIMessageChunk[] => [
    { type: "start" },
    { type: "start-step" },
    {
      type: "tool-output-available",
      toolCallId: "c1",
      output: { wrote: "a.txt" },
    },
    { type: "finish-step" },
    { type: "finish" },
  ];

  const toolPart = (chat: Chat<ChatUIMessage>) =>
    lastAssistant(chat).parts.find(
      (candidate) => candidate.type === "tool-write_file",
    ) as { state: string; approval?: { id: string } };

  const makeSequencedChat = (
    streams: UIMessageChunk[][],
    messages?: ChatUIMessage[],
  ) => {
    const waiters: Array<() => void> = [];
    const chat = new Chat<ChatUIMessage>({
      id: "seam",
      messages,
      transport: sequencedTransport(streams),
      sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
      onFinish: () => waiters.shift()?.(),
    });
    const nextFinish = () =>
      new Promise<void>((resolve) => waiters.push(resolve));
    return { chat, nextFinish };
  };

  test("approving resumes the tool loop", async () => {
    const { chat, nextFinish } = makeSequencedChat([
      approvalStream(),
      completionStream(),
    ]);

    const first = nextFinish();
    await chat.sendMessage({ text: "write a" });
    await first;

    const paused = toolPart(chat);
    expect(paused.state).toBe("approval-requested");

    const resumed = nextFinish();
    await chat.addToolApprovalResponse({
      id: paused.approval!.id,
      approved: true,
    });
    await resumed;

    expect(toolPart(chat).state).toBe("output-available");
  });

  test("a persisted pending approval resumes in a fresh chat", async () => {
    const first = makeSequencedChat([approvalStream()]);
    const firstDone = first.nextFinish();
    await first.chat.sendMessage({ text: "write a" });
    await firstDone;

    const persisted = [...first.chat.messages];
    const paused = toolPart(first.chat);
    expect(paused.state).toBe("approval-requested");

    const reloaded = makeSequencedChat([completionStream()], persisted);

    const resumed = reloaded.nextFinish();
    await reloaded.chat.addToolApprovalResponse({
      id: paused.approval!.id,
      approved: true,
    });
    await resumed;

    expect(toolPart(reloaded.chat).state).toBe("output-available");
  });
});

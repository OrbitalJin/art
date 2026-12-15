import { describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  simulateReadableStream,
  tool,
  type AgentStreamParameters,
  type ChatTransport,
  type StreamTextTransform,
  type TextStreamPart,
  type ToolSet,
  type UIMessageChunk,
} from "ai";
import { z } from "zod";
import { askUserTools } from "@/lib/ai/tools/ask-user";
import { uiToLegacy, type ChatUIMessage } from "./message-adapter";
import {
  SessionChatTransport,
  type SessionAgent,
  type TurnBody,
  type TurnOptions,
} from "./transport";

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

/**
 * The app's own transport, driven by a real chat over a scripted agent. The
 * agent emits the SDK's text-stream parts, so the SDK's message converter and
 * the app transport both run.
 */
describe("Session transport seam", () => {
  const writeFile = tool({
    inputSchema: z.object({ path: z.string() }),
    outputSchema: z.object({ wrote: z.string() }),
  });

  const tools: ToolSet = { ...askUserTools("seam"), write_file: writeFile };

  const turn: TurnOptions = { quick: true, startedAt: 1_700_000_000_000 };
  const body: TurnBody = { turn, modelId: "model-2" };

  /** A transform the test can recognise, standing in for `smoothStream`. */
  const transform: StreamTextTransform<ToolSet> = () => new TransformStream();

  const usage = { inputTokens: 1, outputTokens: 2, totalTokens: 3 };

  const streamEnd: TextStreamPart<ToolSet>[] = [
    {
      type: "finish-step",
      response: { id: "step-1", timestamp: new Date(0), modelId: "seam" },
      usage,
      performance: {},
      finishReason: "stop",
      rawFinishReason: "stop",
      providerMetadata: undefined,
    },
    {
      type: "finish",
      finishReason: "stop",
      rawFinishReason: "stop",
      totalUsage: usage,
    },
  ];

  const streamStart: TextStreamPart<ToolSet>[] = [
    { type: "start" },
    { type: "start-step", request: {}, warnings: [] },
  ];

  const textScript = (text: string): TextStreamPart<ToolSet>[] => [
    ...streamStart,
    { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", text },
    { type: "text-end", id: "t1" },
    ...streamEnd,
  ];

  const askInput = {
    questions: [
      {
        header: "Pick",
        question: "Which one?",
        options: [{ label: "A" }, { label: "B" }],
      },
    ],
  };
  const askOutput = {
    skipped: false,
    answers: [{ question: "Which one?", selected: ["A"] }],
  };

  const questionScript = (): TextStreamPart<ToolSet>[] => [
    ...streamStart,
    {
      type: "tool-call",
      toolCallId: "c1",
      toolName: "ask_user",
      input: askInput,
    },
    {
      type: "tool-result",
      toolCallId: "c1",
      toolName: "ask_user",
      input: askInput,
      output: askOutput,
    },
    ...streamEnd,
  ];

  const writeCall = {
    type: "tool-call",
    toolCallId: "c1",
    toolName: "write_file",
    input: { path: "a.txt" },
  } as const;

  const approvalScript = (): TextStreamPart<ToolSet>[] => [
    ...streamStart,
    writeCall,
    { type: "tool-approval-request", approvalId: "a1", toolCall: writeCall },
    ...streamEnd,
  ];

  const completionScript = (): TextStreamPart<ToolSet>[] => [
    ...streamStart,
    {
      type: "tool-result",
      toolCallId: "c1",
      toolName: "write_file",
      input: { path: "a.txt" },
      output: { wrote: "a.txt" },
    },
    ...streamEnd,
  ];

  const fakeAgent = (scripts: Array<TextStreamPart<ToolSet>[]>) => {
    const calls: Array<AgentStreamParameters<TurnOptions, ToolSet>> = [];
    const queued = [...scripts];

    return {
      tools,
      calls,
      stream: async (params: AgentStreamParameters<TurnOptions, ToolSet>) => {
        calls.push(params);
        const chunks = queued.shift();
        if (!chunks) throw new Error("no scripted stream left");
        return {
          stream: simulateReadableStream({
            chunks,
            initialDelayInMs: 0,
            chunkDelayInMs: 0,
          }),
        } as unknown as Awaited<ReturnType<SessionAgent["stream"]>>;
      },
    };
  };

  const transportChat = (scripts: Array<TextStreamPart<ToolSet>[]>) => {
    const agent = fakeAgent(scripts);
    const waiters: Array<() => void> = [];
    const chat = new Chat<ChatUIMessage>({
      id: "seam-transport",
      transport: new SessionChatTransport({ agent, transform }),
      sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
      onFinish: () => waiters.shift()?.(),
    });
    const nextFinish = () =>
      new Promise<void>((resolve) => waiters.push(resolve));
    return { chat, agent, nextFinish };
  };

  const approvalPart = (chat: Chat<ChatUIMessage>) =>
    lastAssistant(chat).parts.find(
      (part) => part.type === "tool-write_file",
    ) as { state: string; approval?: { id: string } };

  test("forwards the transform and the turn options to the agent call", async () => {
    const { chat, agent } = transportChat([textScript("hello")]);

    await chat.sendMessage({ text: "hi" }, { body });

    expect(agent.calls).toHaveLength(1);
    expect(agent.calls[0].experimental_transform).toBe(transform);
    expect(agent.calls[0].options).toEqual(turn);
    expect(lastAssistant(chat).metadata).toMatchObject({
      createdAt: turn.startedAt,
      modelId: "model-2",
    });
  });

  test("streamed text reaches the adapter as text parts", async () => {
    const { chat } = transportChat([textScript("hello")]);

    await chat.sendMessage({ text: "hi" }, { body });

    expect(uiToLegacy(lastAssistant(chat)).parts).toEqual([
      { type: "text", text: "hello" },
    ]);
  });

  test("a completed question reaches the adapter as a result block", async () => {
    const { chat } = transportChat([questionScript()]);

    await chat.sendMessage({ text: "ask me" }, { body });

    expect(uiToLegacy(lastAssistant(chat)).parts).toContainEqual({
      type: "tool-call",
      id: "c1",
      toolName: "ask_user",
      input: askInput,
      state: "result",
      output: askOutput,
    });
  });

  test("the same turn options reach the agent on approval continuation", async () => {
    const { chat, agent, nextFinish } = transportChat([
      approvalScript(),
      completionScript(),
    ]);

    const first = nextFinish();
    await chat.sendMessage({ text: "write a" }, { body });
    await first;

    const paused = approvalPart(chat);
    expect(paused.state).toBe("approval-requested");

    const resumed = nextFinish();
    await chat.addToolApprovalResponse({
      id: paused.approval!.id,
      approved: true,
      options: { body },
    });
    await resumed;

    expect(agent.calls).toHaveLength(2);
    expect(agent.calls[1].options).toEqual(turn);
    expect(approvalPart(chat).state).toBe("output-available");
  });

  test("dispose releases a chat that never sent", async () => {
    const { chat, agent } = transportChat([]);

    await expect(chat.dispose()).resolves.toBeUndefined();

    expect(chat.status).toBe("ready");
    expect(agent.calls).toHaveLength(0);
  });
});

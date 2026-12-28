import { describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import {
  hasToolCall,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  simulateReadableStream,
  tool,
  ToolLoopAgent,
  type AgentStreamParameters,
  type ChatTransport,
  type StreamTextTransform,
  type TextStreamPart,
  type ToolSet,
  type UIMessageChunk,
} from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";
import { askUserTools } from "@/lib/ai/tools/ask-user";
import { DONE_TOOL_NAME, doneTools } from "@/lib/ai/tools/done";
import {
  blocksOf,
  sanitizeUIMessage,
  textOf,
  type ChatUIMessage,
} from "./message-adapter";
import { resumedTurn } from "./session-chat";
import {
  SessionChatTransport,
  turnBody,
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

    const assistant = lastAssistant(chat);
    expect(assistant.role).toBe("assistant");
    expect(textOf(assistant)).toBe("hello");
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

    expect(blocksOf(lastAssistant(chat))[0]).toEqual({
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

    expect(blocksOf(lastAssistant(chat))[0]).toMatchObject({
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

    expect(blocksOf(lastAssistant(chat))[0]).toMatchObject({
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

  const turn: TurnOptions = { startedAt: 1_700_000_000_000 };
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

    expect(textOf(lastAssistant(chat))).toBe("hello");
  });

  test("a completed question reaches the adapter as a result block", async () => {
    const { chat } = transportChat([questionScript()]);

    await chat.sendMessage({ text: "ask me" }, { body });

    expect(blocksOf(lastAssistant(chat))).toContainEqual({
      id: "c1",
      toolName: "ask_user",
      input: askInput,
      state: "result",
      output: askOutput,
    });
  });

  test("a resumed turn re-uses the paused turn's own options", async () => {
    const { chat, agent, nextFinish } = transportChat([
      approvalScript(),
      completionScript(),
    ]);
    // Distinct from any default, so a fabricated value cannot pass.
    const pausedTurn: TurnOptions = { startedAt: 1_600_000_000_123 };

    const first = nextFinish();
    await chat.sendMessage(
      { text: "write a" },
      { body: turnBody(pausedTurn, "model-2") },
    );
    await first;

    const paused = approvalPart(chat);
    expect(paused.state).toBe("approval-requested");

    // The app derives the resumed body from the paused turn, not from the SDK's
    // request replay: this is the value `respondToApproval` sends.
    const derived = resumedTurn(chat.messages);
    expect(derived).toEqual(pausedTurn);

    const resumed = nextFinish();
    await chat.addToolApprovalResponse({
      id: paused.approval!.id,
      approved: true,
      options: { body: turnBody(derived, "model-2") },
    });
    await resumed;

    expect(agent.calls).toHaveLength(2);
    expect(agent.calls[1].options).toEqual(pausedTurn);
    expect(approvalPart(chat).state).toBe("output-available");
  });

  test("a reloaded paused turn keeps its creation time", async () => {
    const { chat, nextFinish } = transportChat([approvalScript()]);
    const pausedTurn: TurnOptions = { startedAt: 1_600_000_000_456 };

    const first = nextFinish();
    await chat.sendMessage(
      { text: "write a" },
      { body: turnBody(pausedTurn, "model-2") },
    );
    await first;

    // What a v2 session file round trip leaves behind: JSON, then sanitize.
    const reloaded = chat.messages.map((message) =>
      sanitizeUIMessage(JSON.parse(JSON.stringify(message))),
    );

    expect(resumedTurn(reloaded)).toEqual(pausedTurn);
  });

  test("legacy quick metadata loads harmlessly and resumes with startedAt", () => {
    const legacy = [
      {
        id: "u1",
        role: "user",
        parts: [{ type: "text", text: "write a" }],
        metadata: { createdAt: 111, quick: true, explicitQuick: true },
      },
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-write_file",
            toolCallId: "c1",
            state: "approval-requested",
            input: { path: "a.txt" },
            approval: { id: "a1" },
          },
        ],
        metadata: { createdAt: 222, quick: true },
      },
    ] as unknown as ChatUIMessage[];

    const reloaded = legacy.map((message) =>
      sanitizeUIMessage(JSON.parse(JSON.stringify(message))),
    );

    expect(resumedTurn(reloaded)).toEqual({ startedAt: 222 });
  });

  test("dispose releases a chat that never sent", async () => {
    const { chat, agent } = transportChat([]);

    await expect(chat.dispose()).resolves.toBeUndefined();

    expect(chat.status).toBe("ready");
    expect(agent.calls).toHaveLength(0);
  });
});

/**
 * The signal tool driven by a real agent loop, so the SDK executes the tool and
 * emits its result. The only thing asserted is the ordinary finished state: no
 * part of this path knows the tool by name beyond the stop condition.
 */
describe("Signal tool through the agent loop", () => {
  const usage = {
    inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 2, text: 2, reasoning: 0 },
  };

  const summary = { summary: "Shipped the fix." };

  const doneModel = () =>
    new MockLanguageModelV4({
      doStream: async () => ({
        stream: simulateReadableStream({
          initialDelayInMs: 0,
          chunkDelayInMs: 0,
          chunks: [
            { type: "stream-start", warnings: [] },
            {
              type: "tool-call",
              toolCallId: "c1",
              toolName: DONE_TOOL_NAME,
              input: JSON.stringify(summary),
            },
            {
              type: "finish",
              usage,
              finishReason: { unified: "tool-calls", raw: "tool_calls" },
            },
          ],
        }),
      }),
    });

  test("a finished signal call is an ordinary result with its summary", async () => {
    const model = doneModel();
    const chat = new Chat<ChatUIMessage>({
      id: "seam-signal",
      transport: new SessionChatTransport({
        agent: new ToolLoopAgent({
          model,
          tools: doneTools(),
          stopWhen: hasToolCall(DONE_TOOL_NAME),
        }),
        transform: () => new TransformStream(),
      }),
    });
    const body: TurnBody = {
      turn: { startedAt: 1_700_000_000_000 },
      modelId: "model-2",
    };

    await chat.sendMessage({ text: "ship it" }, { body });

    const finished = lastAssistant(chat);
    const part = finished.parts.find((part) => part.type === "tool-done");
    expect(part).toMatchObject({
      state: "output-available",
      input: summary,
      output: summary,
    });

    expect(blocksOf(finished)).toContainEqual({
      id: "c1",
      toolName: DONE_TOOL_NAME,
      input: summary,
      state: "result",
      output: summary,
    });

    // The stop condition still fires on the call: no second model step.
    expect(model.doStreamCalls).toHaveLength(1);
  });
});

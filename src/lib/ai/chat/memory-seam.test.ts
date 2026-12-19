import { beforeEach, describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  simulateReadableStream,
  type AgentStreamParameters,
  type StreamTextTransform,
  type TextStreamPart,
  type ToolSet,
} from "ai";
import { DEFAULT_PERSONA } from "@/lib/ai/prompts/personas";
import { system } from "@/lib/ai/prompts/system";
import { isMutating } from "@/lib/ai/tools/define";
import {
  MEMORY_FORGET_TOOL_NAME,
  MEMORY_READ_TOOL_NAME,
  MEMORY_SAVE_TOOL_NAME,
  MEMORY_SEARCH_TOOL_NAME,
  MEMORY_UPDATE_TOOL_NAME,
  memoryTools,
} from "@/lib/ai/tools/memory";
import { toolsFor } from "@/lib/ai/tools/tools";
import { buildMemoryTurn, memoryRules, type MemoryTurn } from "@/lib/memory/prompt";
import type { MemoryItem } from "@/lib/memory/types";
import { useMemoryStore } from "@/lib/memory/store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionMeta } from "@/lib/store/session/types";
import {
  sanitizeUIMessage,
  type ChatUIMessage,
} from "./message-adapter";
import { resumedTurn } from "./session-chat";
import {
  SessionChatTransport,
  turnBody,
  type TurnOptions,
} from "./transport";

const NOW = 1_700_000_000_000;

const turn = (overrides: Partial<MemoryTurn> = {}): MemoryTurn => ({
  enabled: true,
  prompt: "# MEMORY\nThings you know about the user.\n\n- [M-01][fact] Lives in Kyoto.",
  refs: ["M-01"],
  coreIds: [],
  text: "Where should I go?",
  title: "Dinner",
  recent: [],
  ...overrides,
});

const session = (overrides: Partial<SessionMeta> = {}): SessionMeta => ({
  id: "memory-seam",
  title: "Memory seam",
  accessMode: "autonomous",
  groups: {},
  modelId: "model-1",
  persona: DEFAULT_PERSONA,
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
});

type StreamOptions = AgentStreamParameters<TurnOptions, ToolSet>;

const textScript = (text: string): TextStreamPart<ToolSet>[] => {
  const usage = { inputTokens: 1, outputTokens: 2, totalTokens: 3 };
  return [
    { type: "start" },
    { type: "start-step", request: {}, warnings: [] },
    { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", text },
    { type: "text-end", id: "t1" },
    {
      type: "finish-step",
      response: { id: "step-1", timestamp: new Date(0), modelId: "seam" },
      usage,
      performance: {},
      finishReason: "stop",
      rawFinishReason: "stop",
      providerMetadata: undefined,
    },
    { type: "finish", finishReason: "stop", rawFinishReason: "stop", totalUsage: usage },
  ];
};

const transform: StreamTextTransform<ToolSet> = () => new TransformStream();

const transportChat = (scripts: Array<TextStreamPart<ToolSet>[]>) => {
  const calls: StreamOptions[] = [];
  const queued = [...scripts];
  const agent = {
    tools: {} as ToolSet,
    calls,
    stream: async (params: StreamOptions) => {
      calls.push(params);
      const chunks = queued.shift();
      if (!chunks) throw new Error("no scripted stream left");
      return {
        stream: simulateReadableStream({
          chunks,
          initialDelayInMs: 0,
          chunkDelayInMs: 0,
        }),
      } as unknown as Awaited<ReturnType<typeof agent.stream>>;
    },
  };
  const waiters: Array<() => void> = [];
  const chat = new Chat<ChatUIMessage>({
    id: "memory-seam",
    transport: new SessionChatTransport({ agent, transform }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: () => waiters.shift()?.(),
  });
  const nextFinish = () => new Promise<void>((resolve) => waiters.push(resolve));
  return { chat, agent, nextFinish };
};

const lastAssistant = (chat: Chat<ChatUIMessage>) =>
  [...chat.messages].reverse().find((message) => message.role === "assistant")!;

const run = async (name: string, input: unknown): Promise<unknown> => {
  const entry = memoryTools()[name] as {
    execute?: (value: unknown, options: never) => Promise<unknown>;
  };
  return entry.execute!(input, {} as never);
};

const names = (tools: ToolSet): string[] => Object.keys(tools).sort();

const memoryNames = [
  MEMORY_FORGET_TOOL_NAME,
  MEMORY_READ_TOOL_NAME,
  MEMORY_SAVE_TOOL_NAME,
  MEMORY_SEARCH_TOOL_NAME,
  MEMORY_UPDATE_TOOL_NAME,
].sort();

const memoryToolNamesOnly = (tools: ToolSet): string[] =>
  names(tools).filter((name) => name.startsWith("memory_"));

describe("memory turn seam", () => {
  beforeEach(() => {
    useMemoryStore.setState({ items: [], hydrated: true, hydrationError: null });
    useSettingsStore.setState({ memoryMode: "auto" });
  });

  test("the snapshot rides the turn and stamps only non-core refs", async () => {
    const snapshot = turn({ coreIds: ["M-01"], refs: ["M-02"] });
    const { chat, agent } = transportChat([textScript("Kyoto is lovely.")]);
    const pausedTurn: TurnOptions = {
      quick: false,
      startedAt: NOW,
      memory: snapshot,
    };

    await chat.sendMessage(
      { text: "Where should I go?" },
      { body: turnBody(pausedTurn, "model-2") },
    );

    expect(agent.calls[0].options).toEqual(pausedTurn);
    expect(lastAssistant(chat).metadata?.memoryRefs).toEqual(["M-02"]);
  });

  test("a core-only turn stamps no refs", async () => {
    const snapshot = turn({ refs: [], coreIds: ["M-01"] });
    const { chat } = transportChat([textScript("Sure.")]);

    await chat.sendMessage(
      { text: "Hi" },
      {
        body: turnBody(
          { quick: false, startedAt: NOW, memory: snapshot },
          "model-2",
        ),
      },
    );

    expect(lastAssistant(chat).metadata?.memoryRefs).toBeUndefined();
  });

  test("memoryRefs survives a JSON reload", async () => {
    const snapshot = turn({ refs: ["M-02"] });
    const { chat } = transportChat([textScript("Sure.")]);

    await chat.sendMessage(
      { text: "Hi" },
      {
        body: turnBody(
          { quick: false, startedAt: NOW, memory: snapshot },
          "model-2",
        ),
      },
    );

    const reloaded = sanitizeUIMessage(
      JSON.parse(JSON.stringify(lastAssistant(chat))) as ChatUIMessage,
    );
    expect(reloaded.metadata?.memoryRefs).toEqual(["M-02"]);
  });

  test("a resumed turn recovers the snapshot from the user message", async () => {
    const snapshot = turn({ refs: ["M-02"] });
    const { chat, nextFinish } = transportChat([
      [
        { type: "start" },
        { type: "start-step", request: {}, warnings: [] },
        {
          type: "tool-call",
          toolCallId: "c1",
          toolName: "write_file",
          input: { path: "a.txt" },
        },
        {
          type: "tool-approval-request",
          approvalId: "a1",
          toolCall: {
            type: "tool-call",
            toolCallId: "c1",
            toolName: "write_file",
            input: { path: "a.txt" },
          },
        },
        {
          type: "finish-step",
          response: { id: "step-1", timestamp: new Date(0), modelId: "seam" },
          usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
          performance: {},
          finishReason: "stop",
          rawFinishReason: "stop",
          providerMetadata: undefined,
        },
        {
          type: "finish",
          finishReason: "stop",
          rawFinishReason: "stop",
          totalUsage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
        },
      ],
    ]);
    const pausedTurn: TurnOptions = {
      quick: false,
      startedAt: NOW,
      memory: snapshot,
    };

    const finished = nextFinish();
    await chat.sendMessage(
      { text: "Write a", metadata: { quick: false, memory: snapshot } },
      { body: turnBody(pausedTurn, "model-2") },
    );
    await finished;

    expect(resumedTurn(chat.messages)).toEqual(pausedTurn);

    const reloaded = chat.messages.map((message) =>
      sanitizeUIMessage(JSON.parse(JSON.stringify(message))),
    );
    expect(resumedTurn(reloaded)).toEqual(pausedTurn);
  });

  test("tools follow the snapshot matrix", async () => {
    const enabled = turn();
    const off = buildMemoryTurn({
      items: [],
      mode: "off",
      sessionEnabled: true,
      accessMode: "autonomous",
      quick: false,
      text: "",
      title: "",
      recent: [],
    });

    const full = await toolsFor(session(), false, false, enabled);
    expect(memoryToolNamesOnly(full)).toEqual(memoryNames);
    for (const name of memoryNames) {
      expect(Boolean((full[name] as { description?: string }).description)).toBe(true);
    }

    const readonly = await toolsFor(
      session({ accessMode: "readonly" }),
      false,
      false,
      enabled,
    );
    expect(memoryToolNamesOnly(readonly)).toEqual(
      [MEMORY_READ_TOOL_NAME, MEMORY_SEARCH_TOOL_NAME].sort(),
    );
    for (const [name, entry] of Object.entries(readonly)) {
      if (name.startsWith("memory_")) expect(isMutating(entry)).toBe(false);
    }

    const quick = await toolsFor(session(), true, false, enabled);
    expect(memoryToolNamesOnly(quick)).toEqual(
      [MEMORY_READ_TOOL_NAME, MEMORY_SEARCH_TOOL_NAME].sort(),
    );

    const privateSession = await toolsFor(
      session({ memoryEnabled: false }),
      false,
      false,
    );
    expect(memoryToolNamesOnly(privateSession)).toEqual([]);

    const offTools = await toolsFor(session(), false, false, off);
    expect(memoryToolNamesOnly(offTools)).toEqual([]);
  });

  test("the system prompt carries the section and capture rules when on", () => {
    const snapshot = turn();
    const profiles = {
      user: { name: "Cath", occupation: "", languages: "", goals: "", about: "" },
      agent: {
        personality: "",
        communicationStyle: "",
        background: "",
        quirks: "",
      },
    };

    const on = system({
      profiles,
      acts: true,
      accessMode: "autonomous",
      memory: { prompt: snapshot.prompt, rules: memoryRules(true) },
    });
    expect(on).toContain("# MEMORY");
    expect(on).toContain("[M-01][fact]");
    expect(on).toContain("# MEMORY RULES");
    expect(on).toContain("Search before saving");

    const off = system({ profiles, acts: true, accessMode: "autonomous" });
    expect(off).not.toContain("# MEMORY");
  });

  test("a mode change affects the next snapshot, not the one in flight", async () => {
    const inFlight = buildMemoryTurn({
      items: [],
      mode: "off",
      sessionEnabled: true,
      accessMode: "autonomous",
      quick: false,
      text: "Hi",
      title: "New",
      recent: [],
    });
    expect(inFlight.enabled).toBe(false);

    useSettingsStore.setState({ memoryMode: "auto" });

    // The already-computed snapshot still gates this turn off.
    const current = await toolsFor(session(), false, false, inFlight);
    expect(memoryToolNamesOnly(current)).toEqual([]);

    const next = buildMemoryTurn({
      items: [],
      mode: useSettingsStore.getState().memoryMode,
      sessionEnabled: true,
      accessMode: "autonomous",
      quick: false,
      text: "Hi",
      title: "New",
      recent: [],
    });
    const following = await toolsFor(session(), false, false, next);
    expect(memoryToolNamesOnly(following)).toEqual(memoryNames);
  });

  test("a saved item is recalled in a second session, then absent after forget", async () => {
    const text = "I live in Kyoto now.";

    const first = buildMemoryTurn({
      items: useMemoryStore.getState().items,
      mode: "auto",
      sessionEnabled: true,
      accessMode: "autonomous",
      quick: false,
      text,
      title: "Moving",
      recent: [],
    });
    expect(first.enabled).toBe(true);

    const saved = (await run(MEMORY_SAVE_TOOL_NAME, {
      kind: "fact",
      statement: "Lives in Kyoto.",
      subject: "home",
    })) as { ok: boolean; item?: MemoryItem; status?: string };
    expect(saved).toMatchObject({ ok: true, status: "active" });

    const second = buildMemoryTurn({
      items: useMemoryStore.getState().items,
      mode: "auto",
      sessionEnabled: true,
      accessMode: "autonomous",
      quick: false,
      text: "Any good restaurants near my home in Kyoto?",
      title: "Dinner",
      recent: [],
    });
    expect(second.refs).toEqual([saved.item!.id]);
    expect(second.prompt).toContain("Lives in Kyoto.");

    const forgotten = (await run(MEMORY_FORGET_TOOL_NAME, {
      id: saved.item!.id,
    })) as { ok: boolean };
    expect(forgotten.ok).toBe(true);
    expect(useMemoryStore.getState().items).toEqual([]);

    const third = buildMemoryTurn({
      items: useMemoryStore.getState().items,
      mode: "auto",
      sessionEnabled: true,
      accessMode: "autonomous",
      quick: false,
      text: "Any good restaurants near my home in Kyoto?",
      title: "Dinner",
      recent: [],
    });
    expect(third.refs).toEqual([]);
    expect(third.prompt).toBe("");
  });
});

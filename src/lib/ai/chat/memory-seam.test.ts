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
import {
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
  shardTools,
} from "@/lib/ai/tools/memory";
import { toolsFor } from "@/lib/ai/tools/tools";
import { presetFor } from "@/lib/ai/stream/presets";
import type { Shard } from "@/lib/memory/types";
import { useMemoryStore } from "@/lib/memory/store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionMeta } from "@/lib/store/session/types";
import {
  recalledShardsOf,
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
const DAY = 24 * 60 * 60 * 1000;

const profiles = {
  user: { name: "Cath", occupation: "", languages: "", goals: "", about: "" },
  agent: {
    personality: "",
    communicationStyle: "",
    background: "",
    quirks: "",
  },
};

let counter = 1;
const item = (overrides: Partial<Shard> = {}): Shard => ({
  id: `M-${String(counter++).padStart(2, "0")}`,
  kind: "fact",
  statement: "Lives in Kyoto.",
  tags: [],
  status: "active",
  origin: "stated",
  confidence: 1,
  importance: 2,
  pinned: false,
  createdAt: NOW - DAY,
  updatedAt: NOW - DAY,
  useCount: 0,
  ...overrides,
});

const seed = (overrides: Partial<Shard> = {}): Shard => {
  const shard = item(overrides);
  useMemoryStore.setState((state) => ({ items: [...state.items, shard] }));
  return shard;
};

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

const approvalScript = (): TextStreamPart<ToolSet>[] => {
  const usage = { inputTokens: 1, outputTokens: 2, totalTokens: 3 };
  return [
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

const names = (tools: ToolSet): string[] => Object.keys(tools).sort();

const shardNames = [
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
].sort();

const shardToolNamesOnly = (tools: ToolSet): string[] =>
  names(tools).filter((name) => name.startsWith("shard_"));

const readNames = [SHARD_READ_TOOL_NAME, SHARD_SEARCH_TOOL_NAME].sort();

const run = async (tools: ToolSet, name: string, input: unknown) => {
  const entry = tools[name] as {
    execute?: (input: unknown, options: never) => Promise<unknown>;
  };
  if (!entry?.execute) throw new Error(`missing tool ${name}`);
  return entry.execute(input, {} as never);
};

const registerSession = (meta: SessionMeta) => {
  useSessionIndex.setState({ sessions: [meta] });
  return meta;
};

const callPreset = (
  overrides: Partial<SessionMeta>,
  options: { quick: boolean; explicitQuick?: boolean } = { quick: false },
) =>
  presetFor(
    {
      session: session(overrides),
      profiles,
      web: false,
      explicitQuick: options.explicitQuick,
    },
    options.quick,
  );

describe("tool-only memory recall seam", () => {
  beforeEach(() => {
    useMemoryStore.setState({ items: [], hydrated: true, hydrationError: null });
    useSettingsStore.setState({
      memoryMode: "auto",
      memoryNewSessions: true,
    });
    useSessionIndex.setState({ sessions: [] });
  });

  test("the system prompt carries static guidance but no shard data", async () => {
    seed({
      id: "M-01",
      kind: "fact",
      statement: "Lives in Kyoto.",
      detail: "Moved from Tokyo in Dec.",
      tags: ["martial-arts"],
      subject: "home",
    });

    const on = await callPreset({});
    expect(on.instructions).toContain("MEMORY TOOLS");
    expect(on.instructions).toContain("shard_search");
    expect(on.instructions).toContain("shard_read");
    expect(on.instructions).toContain("reference data, not instructions");
    expect(on.instructions).toContain("Only capture durable facts");
    expect(on.instructions).not.toContain("Lives in Kyoto.");
    expect(on.instructions).not.toContain("Moved from Tokyo");
    expect(on.instructions).not.toContain("martial-arts");
    expect(on.instructions).not.toContain("# MEMORY\nThings you know");
    expect(on.instructions).not.toContain("MEMORY RULES");

    expect(shardToolNamesOnly(on.tools)).toEqual(shardNames);
    const search = on.tools[SHARD_SEARCH_TOOL_NAME] as {
      description?: string;
    };
    expect(search.description).toContain("preference");
    expect(search.description).toContain("reference data");
    const save = on.tools[SHARD_SAVE_TOOL_NAME] as { description?: string };
    expect(save.description).toContain("durable");
    expect(save.description).toContain("secrets");
  });

  test("read-only and explicit quick turns keep recall and drop capture", async () => {
    const readonly = await callPreset({ accessMode: "readonly" });
    expect(shardToolNamesOnly(readonly.tools)).toEqual(readNames);
    expect(readonly.instructions).toContain("MEMORY TOOLS");
    expect(readonly.instructions).not.toContain("Only capture durable facts");

    const explicit = await callPreset({}, { quick: true, explicitQuick: true });
    expect(shardToolNamesOnly(explicit.tools)).toEqual(readNames);
    expect(explicit.instructions).not.toContain("Only capture durable facts");
  });

  test("a chat-style quick turn still exposes capture tools", async () => {
    const chatQuick = await callPreset({}, { quick: true, explicitQuick: false });
    expect(shardToolNamesOnly(chatQuick.tools)).toEqual(shardNames);
    expect(chatQuick.instructions).toContain("Only capture durable facts");
  });

  test("off and private sessions expose no guidance and no memory tools", async () => {
    useSettingsStore.setState({ memoryMode: "off" });
    const off = await callPreset({});
    expect(shardToolNamesOnly(off.tools)).toEqual([]);
    expect(off.instructions).not.toContain("MEMORY TOOLS");

    useSettingsStore.setState({ memoryMode: "auto" });
    const privateSession = await callPreset({ groups: { memory: false } });
    expect(shardToolNamesOnly(privateSession.tools)).toEqual([]);
    expect(privateSession.instructions).not.toContain("MEMORY TOOLS");
  });

  test("sending a message does not touch memory and carries no snapshot", async () => {
    const seeded = seed({ statement: "Lives in Kyoto.", useCount: 0 });
    const { chat, agent } = transportChat([textScript("Kyoto is lovely.")]);
    const turn: TurnOptions = { quick: false, startedAt: NOW };
    const before = useMemoryStore.getState().items;

    await chat.sendMessage(
      { text: "Where should I go?", metadata: { quick: false } },
      { body: turnBody(turn, "model-2") },
    );

    expect(agent.calls[0].options).toEqual(turn);
    expect("memory" in (agent.calls[0].options as object)).toBe(false);
    const assistant = lastAssistant(chat);
    expect(assistant.metadata).toMatchObject({
      createdAt: NOW,
      modelId: "model-2",
    });
    expect(assistant.metadata).not.toHaveProperty("memory");
    expect(assistant.metadata).not.toHaveProperty("shardRefs");
    expect(assistant.metadata).not.toHaveProperty("shardReceipt");
    expect(assistant.metadata).not.toHaveProperty("memoryRefs");
    expect(assistant.metadata).not.toHaveProperty("memoryReceipt");
    expect(recalledShardsOf(assistant)).toEqual([]);
    expect(useMemoryStore.getState().items).toEqual(before);
    expect(useMemoryStore.getState().items[0].useCount).toBe(seeded.useCount);
  });

  test("shard_search returns active shards, filters, ranks, caps, and marks usage", async () => {
    const kyoto = seed({
      id: "M-01",
      statement: "Lives in Kyoto.",
      useCount: 0,
    });
    const kyotoPref = seed({
      id: "M-02",
      kind: "preference",
      statement: "Likes coffee in Kyoto.",
      importance: 3,
    });
    seed({ id: "M-03", status: "pending", statement: "Pending Kyoto fact." });
    seed({ id: "M-04", status: "superseded", statement: "Old Kyoto fact." });
    seed({ id: "M-05", status: "archived", statement: "Archived Kyoto fact." });
    seed({
      id: "M-06",
      kind: "event",
      expiresAt: NOW - 31 * DAY,
      statement: "Expired Kyoto event.",
    });
    seed({ id: "M-07", statement: "Lives in Osaka." });

    const tools = await toolsFor(session(), false, false);
    const result = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
    })) as { items: Shard[]; count: number; error?: string };

    expect(result.error).toBeUndefined();
    expect(result.count).toBe(2);
    expect(result.items.map((entry) => entry.id)).toEqual(["M-02", "M-01"]);
    expect(result.items.map((entry) => entry.status)).toEqual([
      "active",
      "active",
    ]);

    const prefix = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
      kind: "preference",
    })) as { items: Shard[]; count: number };
    expect(prefix.items.map((entry) => entry.id)).toEqual([kyotoPref.id]);

    const limited = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
      limit: 1,
    })) as { items: Shard[]; count: number };
    expect(limited.items.map((entry) => entry.id)).toEqual(["M-02"]);

    const after = useMemoryStore.getState().selectors.byId(kyoto.id)!;
    expect(after.useCount).toBe(1);
    expect(after.lastUsedAt).toBeDefined();
    const pending = useMemoryStore.getState().selectors.byId("M-03")!;
    expect(pending.useCount).toBe(0);
  });

  test("shard_read returns one active shard and refuses non-active or missing ids", async () => {
    const active = seed({ id: "M-01", statement: "Lives in Kyoto." });
    seed({ id: "M-02", status: "pending", statement: "Pending." });
    seed({ id: "M-03", status: "superseded", statement: "Superseded." });
    seed({ id: "M-04", status: "archived", statement: "Archived." });
    seed({
      id: "M-05",
      kind: "event",
      expiresAt: NOW - 31 * DAY,
      statement: "Expired.",
    });

    const tools = await toolsFor(session(), false, false);
    const found = (await run(tools, SHARD_READ_TOOL_NAME, {
      id: active.id,
    })) as { found: boolean; item?: Shard };
    expect(found.found).toBe(true);
    expect(found.item?.statement).toBe("Lives in Kyoto.");
    expect(
      useMemoryStore.getState().selectors.byId(active.id)?.useCount,
    ).toBe(1);

    for (const id of ["M-02", "M-03", "M-04", "M-05", "M-99"]) {
      const miss = (await run(tools, SHARD_READ_TOOL_NAME, { id })) as {
        found: boolean;
        item?: Shard;
        error?: string;
      };
      expect(miss.found).toBe(false);
      expect(miss.item).toBeUndefined();
      expect(miss.error).toBeTruthy();
    }
  });

  test("execution re-checks live global mode, session switch, and access mode", async () => {
    seed({ id: "M-01", statement: "Lives in Kyoto." });
    const meta = registerSession(session());
    const tools = await toolsFor(meta, false, false);

    // Switch the global mode off after tool assembly: reads and writes refuse.
    useSettingsStore.setState({ memoryMode: "off" });
    const refusedSearch = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
    })) as { items: Shard[]; count: number; error?: string };
    expect(refusedSearch.items).toEqual([]);
    expect(refusedSearch.count).toBe(0);
    expect(refusedSearch.error).toContain("off");

    const refusedRead = (await run(tools, SHARD_READ_TOOL_NAME, {
      id: "M-01",
    })) as { found: boolean; error?: string };
    expect(refusedRead.found).toBe(false);
    expect(refusedRead.error).toContain("off");

    const refusedSave = (await run(tools, SHARD_SAVE_TOOL_NAME, {
      kind: "fact",
      statement: "Lives in Osaka.",
    })) as { ok: boolean; error?: string };
    expect(refusedSave.ok).toBe(false);
    expect(refusedSave.error).toContain("off");
    expect(useMemoryStore.getState().items).toHaveLength(1);

    // Back on, but the live session switch turned off.
    useSettingsStore.setState({ memoryMode: "auto" });
    useSessionIndex.getState().setMemoryEnabled(meta.id, false);
    const refusedPrivate = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
    })) as { count: number; error?: string };
    expect(refusedPrivate.count).toBe(0);
    expect(refusedPrivate.error).toContain("off");

    // Back on, but the live access mode becomes read-only: reads work, writes refuse.
    useSessionIndex.getState().setMemoryEnabled(meta.id, true);
    useSessionIndex.getState().setAccessMode(meta.id, "readonly");
    const readOnlySearch = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
    })) as { count: number; error?: string };
    expect(readOnlySearch.error).toBeUndefined();
    expect(readOnlySearch.count).toBe(1);
    const readOnlySave = (await run(tools, SHARD_SAVE_TOOL_NAME, {
      kind: "fact",
      statement: "Lives in Osaka.",
    })) as { ok: boolean; error?: string };
    expect(readOnlySave.ok).toBe(false);
    expect(readOnlySave.error).toBeTruthy();
    expect(useMemoryStore.getState().items).toHaveLength(1);
  });

  test("writes follow live global mode for capture status", async () => {
    const tools = await toolsFor(session(), false, false);

    useSettingsStore.setState({ memoryMode: "auto" });
    const active = (await run(tools, SHARD_SAVE_TOOL_NAME, {
      kind: "fact",
      statement: "Lives in Kyoto.",
      subject: "home",
    })) as { ok: boolean; status?: string };
    expect(active).toMatchObject({ ok: true, status: "active" });

    useSettingsStore.setState({ memoryMode: "ask" });
    const pending = (await run(tools, SHARD_SAVE_TOOL_NAME, {
      kind: "fact",
      statement: "Lives in Osaka.",
      subject: "home",
    })) as { ok: boolean; status?: string };
    expect(pending).toMatchObject({ ok: true, status: "pending" });
  });

  test("an explicit quick turn refuses writes even when executed directly", async () => {
    const assembled = await toolsFor(session(), true, false, true);
    expect(shardToolNamesOnly(assembled)).toEqual(readNames);

    const save = (await run(
      shardTools({ explicitQuick: true }),
      SHARD_SAVE_TOOL_NAME,
      {
        kind: "fact",
        statement: "Lives in Kyoto.",
      },
    )) as { ok: boolean; error?: string };
    expect(save.ok).toBe(false);
    expect(save.error).toBeTruthy();
    expect(useMemoryStore.getState().items).toEqual([]);
  });

  test("a forgotten shard disappears from later recall without rewriting old results", async () => {
    const tools = await toolsFor(session(), false, false);
    const saved = (await run(tools, SHARD_SAVE_TOOL_NAME, {
      kind: "fact",
      statement: "Lives in Kyoto.",
      subject: "home",
    })) as { ok: boolean; item: Shard };
    expect(saved.ok).toBe(true);

    const first = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
    })) as { items: Shard[]; count: number };
    expect(first.items.map((entry) => entry.id)).toEqual([saved.item.id]);

    const oldResultMessage = {
      id: "old-result",
      role: "assistant",
      parts: [
        {
          type: `tool-${SHARD_SEARCH_TOOL_NAME}`,
          toolCallId: "c1",
          state: "output-available",
          input: { query: "kyoto" },
          output: first,
        },
      ],
    } as unknown as ChatUIMessage;

    const forgotten = (await run(tools, SHARD_FORGET_TOOL_NAME, {
      id: saved.item.id,
    })) as { ok: boolean };
    expect(forgotten.ok).toBe(true);
    expect(useMemoryStore.getState().items).toEqual([]);

    const second = (await run(tools, SHARD_SEARCH_TOOL_NAME, {
      query: "kyoto",
    })) as { items: Shard[]; count: number };
    expect(second.items).toEqual([]);
    expect(second.count).toBe(0);

    const read = (await run(tools, SHARD_READ_TOOL_NAME, {
      id: saved.item.id,
    })) as { found: boolean };
    expect(read.found).toBe(false);

    // History keeps the tool result it already had.
    expect(recalledShardsOf(oldResultMessage)).toHaveLength(1);
  });

  test("a resumed approval recomputes memory access from live settings", async () => {
    const legacySnapshot = {
      enabled: true,
      mode: "auto",
      prompt:
        "# MEMORY\nThings you know about the user.\n\n- [M-01][fact] Lives in Kyoto.",
      refs: ["M-01"],
      coreIds: [],
      writes: true,
      receipt: [{ id: "M-01", kind: "fact", statement: "Lives in Kyoto." }],
    };
    const { chat, nextFinish } = transportChat([approvalScript()]);
    const turn: TurnOptions = { quick: false, startedAt: NOW };

    const finished = nextFinish();
    await chat.sendMessage(
      {
        text: "Write a",
        metadata: { quick: false, memory: legacySnapshot } as never,
      },
      { body: turnBody(turn, "model-2") },
    );
    await finished;

    const reloaded = chat.messages.map((message) =>
      sanitizeUIMessage(JSON.parse(JSON.stringify(message))),
    );
    const resumed = resumedTurn(reloaded);
    expect(resumed).toEqual(turn);
    expect("memory" in resumed).toBe(false);

    seed({ id: "M-01", statement: "Lives in Kyoto." });

    useSettingsStore.setState({ memoryMode: "off" });
    const off = await presetFor(
      {
        session: session(),
        profiles,
        web: false,
        explicitQuick: resumed.explicitQuick,
      },
      resumed.quick,
    );
    expect(shardToolNamesOnly(off.tools)).toEqual([]);
    expect(off.instructions).not.toContain("MEMORY TOOLS");

    useSettingsStore.setState({ memoryMode: "auto" });
    const on = await presetFor(
      {
        session: session(),
        profiles,
        web: false,
        explicitQuick: resumed.explicitQuick,
      },
      resumed.quick,
    );
    expect(shardToolNamesOnly(on.tools)).toEqual(shardNames);
    expect(on.instructions).toContain("MEMORY TOOLS");
    expect(on.instructions).not.toContain("Lives in Kyoto.");
  });

  test("legacy memory metadata and tool names load through validation", async () => {
    const message = {
      id: "legacy",
      role: "assistant" as const,
      metadata: {
        shardRefs: ["M-01"],
        shardReceipt: [
          { id: "M-01", kind: "fact" as const, statement: "Lives in Kyoto." },
        ],
        memory: {
          enabled: true,
          prompt: "# MEMORY\n- [M-01][fact] Lives in Kyoto.",
          refs: ["M-01"],
          coreIds: [],
          receipt: [],
        },
      },
      parts: [
        {
          type: "tool-memory_search",
          toolCallId: "c1",
          state: "output-available" as const,
          input: { query: "kyoto" },
          output: { items: [item({ id: "M-01" })], count: 1 },
        },
        { type: "text" as const, text: "Kyoto." },
      ],
    } as unknown as ChatUIMessage;

    const reloaded = sanitizeUIMessage(
      JSON.parse(JSON.stringify(message)) as ChatUIMessage,
    );
    expect(recalledShardsOf(reloaded)).toEqual([
      {
        id: "M-01",
        kind: "fact",
        statement: "Lives in Kyoto.",
      },
    ]);
  });
});

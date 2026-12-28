import { beforeEach, describe, expect, test } from "bun:test";
import type { ToolSet } from "ai";
import { createSessionAgent } from "@/lib/ai/chat/agent";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import {
  parseBtwCommand,
  seedSideChatMessages,
} from "@/lib/ai/chat/sidechat";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import {
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import { PLAN_TOOL_NAME } from "@/lib/ai/tools/plan";
import { CREATE_TASKS_TOOL_NAME } from "@/lib/ai/tools/tasks";

const message = (
  id: string,
  role: "user" | "assistant",
  text: string,
  overrides: Partial<ChatUIMessage> = {},
): ChatUIMessage =>
  ({
    id,
    role,
    parts: [{ type: "text", text, state: "done" }],
    metadata: { createdAt: id.length },
    ...overrides,
  }) as ChatUIMessage;

describe("parseBtwCommand", () => {
  test("matches bare, questioned, and draft-prefixed trailing commands", () => {
    expect(parseBtwCommand("/btw")).toEqual({ rest: "", question: "" });
    expect(parseBtwCommand("/btw why does that happen?")).toEqual({
      rest: "",
      question: "why does that happen?",
    });
    expect(parseBtwCommand("keep this draft\n/btw what about this?")).toEqual({
      rest: "keep this draft",
      question: "what about this?",
    });
    expect(parseBtwCommand("first line\nsecond line\n/btw   spaced  ")).toEqual({
      rest: "first line\nsecond line",
      question: "spaced",
    });
  });

  test("is case-insensitive and allows whitespace around the command", () => {
    expect(parseBtwCommand("/BTW   Question here")).toEqual({
      rest: "",
      question: "Question here",
    });
    expect(parseBtwCommand("draft  \n  /bTw\tq")).toEqual({
      rest: "draft  ",
      question: "q",
    });
    expect(parseBtwCommand("/btw   ")).toEqual({ rest: "", question: "" });
  });

  test("does not match non-commands or mid-line mentions", () => {
    expect(parseBtwCommand("/btwfoo")).toBeNull();
    expect(parseBtwCommand("/btwfoo question")).toBeNull();
    expect(parseBtwCommand("hello /btw question")).toBeNull();
    expect(parseBtwCommand("draft\nhello /btw question")).toBeNull();
    expect(parseBtwCommand("draft /btw")).toBeNull();
    expect(parseBtwCommand("")).toBeNull();
  });
});

describe("seedSideChatMessages", () => {
  const source = (): ChatUIMessage[] => [
    message("u1", "user", "hello", {
      metadata: { createdAt: 1, displayText: "hello" },
    }),
    message("a1", "assistant", "hi", {
      metadata: {
        createdAt: 2,
        modelId: "model-2",
        usage: { input: 1, output: 2 },
      },
    }),
  ];

  test("clones deeply without mutating the source transcript", () => {
    const original = source();
    const seed = seedSideChatMessages(original);

    expect(seed).toEqual(original);
    expect(seed).not.toBe(original);
    expect(seed[0]).not.toBe(original[0]);
    expect(seed[0].parts).not.toBe(original[0].parts);
    expect(seed[0].parts[0]).not.toBe(original[0].parts[0]);
    expect(seed[0].metadata).not.toBe(original[0].metadata);

    (seed[0].parts[0] as { text: string }).text = "changed";
    (seed[0].metadata as { displayText?: string }).displayText = "changed";
    seed[1].metadata = { ...seed[1].metadata, modelId: "model-3" };

    expect(original[0].parts[0]).toMatchObject({ text: "hello" });
    expect(original[0].metadata?.displayText).toBe("hello");
    expect(original[1].metadata?.modelId).toBe("model-2");
  });

  test("drops the trailing assistant while the main turn is in flight or pending", () => {
    const original = source();

    expect(seedSideChatMessages(original, { busy: true }).map((m) => m.id)).toEqual([
      "u1",
    ]);
    expect(
      seedSideChatMessages(original, { pendingApproval: true }).map((m) => m.id),
    ).toEqual(["u1"]);
    expect(seedSideChatMessages(original).map((m) => m.id)).toEqual(["u1", "a1"]);

    const latestUser = original.slice(0, 1);
    expect(seedSideChatMessages(latestUser, { busy: true }).map((m) => m.id)).toEqual([
      "u1",
    ]);
  });
});

const scopedSession = (overrides: Partial<SessionMeta> = {}): SessionMeta => ({
  id: "sidechat-policy",
  title: "Side chat policy",
  accessMode: "autonomous",
  folders: [{ id: "root", name: "root", path: "/home/root" }],
  groups: {
    plan: true,
    askUser: true,
    tasks: true,
    youtube: true,
    read_sheet: true,
  },
  modelId: "model-1",
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
});

describe("side chat read-only policy", () => {
  beforeEach(() => {
    useSessionIndex.setState({ sessions: [] });
    useSettingsStore.setState({
      keys: { gateway: "test", exa: "test", usda: "test" },
      memoryMode: "auto",
      memoryNewSessions: true,
    });
  });

  test("overrides an autonomous session to read-only without changing its scope", async () => {
    const meta = scopedSession();
    useSessionIndex.setState({ sessions: [meta] });

    const agent = createSessionAgent(meta.id, meta, {
      accessMode: "readonly",
      maxSteps: 3,
    });
    const prepareCall = agent.settings.prepareCall;
    expect(prepareCall).toBeDefined();

    const prepared = (await prepareCall?.({
      options: { startedAt: 1 },
    } as never)) as {
      instructions: string;
      tools: ToolSet;
      toolApproval?: unknown;
      stopWhen?: Array<(input: { steps: unknown[] }) => boolean>;
    };

    expect(prepared.instructions).toContain(
      "You are in read-only mode. You can read, search, and ask questions, " +
        "but you cannot create, edit, or delete anything.",
    );
    expect(prepared.instructions).not.toContain(
      "You have tools and can take real actions.",
    );
    expect(prepared.instructions).not.toContain("Only capture durable facts");

    expect(prepared.tools.read_file).toBeDefined();
    expect(prepared.tools.journal_read).toBeDefined();
    expect(prepared.tools.web_search).toBeDefined();
    expect(prepared.tools[SHARD_SEARCH_TOOL_NAME]).toBeDefined();
    expect(prepared.tools[SHARD_READ_TOOL_NAME]).toBeDefined();

    for (const dropped of [
      "write_file",
      "edit_file",
      CREATE_TASKS_TOOL_NAME,
      PLAN_TOOL_NAME,
      ASK_USER_TOOL_NAME,
      DONE_TOOL_NAME,
      SHARD_SAVE_TOOL_NAME,
      SHARD_UPDATE_TOOL_NAME,
      SHARD_FORGET_TOOL_NAME,
    ]) {
      expect(prepared.tools[dropped]).toBeUndefined();
    }
    expect(prepared.toolApproval).toBeUndefined();

    const steps = (count: number) =>
      Array.from({ length: count }, () => ({ toolCalls: [], usage: {} }));
    expect(
      prepared.stopWhen?.some((condition) => condition({ steps: steps(3) })),
    ).toBe(true);
    expect(
      prepared.stopWhen?.some((condition) => condition({ steps: steps(2) })),
    ).toBe(false);

    // The source session is untouched; the override is per side-chat turn.
    expect(useSessionIndex.getState().getMeta(meta.id)?.accessMode).toBe(
      "autonomous",
    );
  });
});

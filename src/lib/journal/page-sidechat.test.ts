import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Chat } from "@ai-sdk/react";
import type { ToolSet } from "ai";
import { createPageChatAgent, pageChatBaseTools } from "@/lib/ai/chat/page-chat-agent";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { registerPageFlush } from "@/lib/editor/page-saves";
import type { SideChatTarget } from "@/lib/sidechat/types";
import {
  hideSideChatState,
  openSideChatState,
  syncSideChatTargetState,
  toggleSideChatState,
} from "@/lib/sidechat/state";
import { journalContentStore } from "@/lib/store/journal/content-store";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import type { PageMeta } from "@/lib/store/journal/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import { ExaTools } from "@/lib/ai/tools/exa";
import { JOURNAL_READ_TOOL_NAME } from "@/lib/ai/tools/journal";
import {
  SHARD_SAVE_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import { PLAN_TOOL_NAME } from "@/lib/ai/tools/plan";
import { CREATE_TASKS_TOOL_NAME } from "@/lib/ai/tools/tasks";
import {
  formatPageContext,
  PAGE_SIDE_CHAT_EMPTY_HINT,
  PAGE_SIDE_CHAT_STARTERS,
  PAGE_SIDE_CHAT_UNAVAILABLE,
  pageSideChatTarget,
} from "./page-sidechat";

const pageMeta = (overrides: Partial<PageMeta> = {}): PageMeta => ({
  id: "page-1",
  title: "Reading notes",
  tags: ["ideas", "reading"],
  workspace: "research",
  wordCount: 0,
  createdAt: 1,
  updatedAt: 1,
  lastViewedAt: 1,
  ...overrides,
});

const setPages = (...pages: PageMeta[]) => {
  useJournalIndex.setState({
    pages,
    activeId: pages[0]?.id ?? null,
    hydrated: true,
    initialized: true,
  });
};

const setKeys = (exa = "exa-key") => {
  useSettingsStore.setState({
    keys: { gateway: "gateway-key", exa, usda: "" },
    defaultModel: "model-1",
  });
};

const unregisters: Array<() => void> = [];
afterEach(() => {
  while (unregisters.length) unregisters.pop()?.();
});

const fakeChat = (status: Chat<ChatUIMessage>["status"] = "ready") => {
  const sent: Array<{
    message: ChatUIMessage;
    options: { body?: { modelId?: string } };
  }> = [];
  let cleared = 0;
  const chat = {
    status,
    messages: [] as ChatUIMessage[],
    clearError: () => {
      cleared += 1;
    },
    sendMessage: async (
      message: ChatUIMessage,
      options: { body?: { modelId?: string } },
    ) => {
      sent.push({ message, options });
    },
  };
  return {
    chat: chat as unknown as Chat<ChatUIMessage>,
    sent,
    cleared: () => cleared,
  };
};

const textOfMessage = (message: ChatUIMessage): string =>
  message.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");

describe("formatPageContext", () => {
  test("includes id, title, tags, workspace, and the full markdown body", () => {
    const markdown = "# Heading\n\nFirst paragraph.\n\n- one\n- two";
    const context = formatPageContext(pageMeta(), markdown);

    expect(context).toContain("<page_context>");
    expect(context).toContain("</page_context>");
    expect(context).toContain("id: page-1");
    expect(context).toContain("title: Reading notes");
    expect(context).toContain("tags: ideas, reading");
    expect(context).toContain("workspace: research");
    expect(context).toContain(markdown);
  });

  test("marks missing tags clearly", () => {
    const context = formatPageContext(pageMeta({ tags: [] }), "Body");
    expect(context).toContain("tags: (none)");
  });
});

describe("page sidechat target", () => {
  beforeEach(() => {
    setPages(pageMeta());
    journalContentStore.setState({ cache: { "page-1": "Cached body" } });
    setKeys();
  });

  test("exposes the page target copy and a live default model fallback", () => {
    const target = pageSideChatTarget("page-1");
    expect(target).not.toBeNull();
    expect(target?.key).toBe("page:page-1");
    expect(target?.title).toBe("Side chat");
    expect(target?.subtitle).toBe("Reading notes");
    expect(target?.placeholder).toBe("Ask a question…");
    expect(target?.starters).toEqual([...PAGE_SIDE_CHAT_STARTERS]);
    expect(target?.readOnly).toBe(true);
    expect(target?.emptyHint).toBe(PAGE_SIDE_CHAT_EMPTY_HINT);

    expect(target?.fallbackModelId).toBe("model-1");
    useSettingsStore.setState({ defaultModel: "model-2" });
    expect(target?.fallbackModelId).toBe("model-2");
  });

  test("is available only while the journal page exists", () => {
    const target = pageSideChatTarget("page-1");
    expect(target?.isAvailable()).toBe(true);
    expect(pageSideChatTarget("missing")).toBeNull();

    useJournalIndex.getState().removePage("page-1");
    expect(target?.isAvailable()).toBe(false);
    expect(target?.create()).toBeNull();
  });

  test("guards busy chat, missing page, key, and model inline", () => {
    const target = pageSideChatTarget("page-1") as SideChatTarget;
    expect(target.guardError(fakeChat("ready").chat)).toBeNull();
    expect(target.guardError(fakeChat("streaming").chat)).toBe(
      "Side chat is still replying.",
    );

    useSettingsStore.setState({ keys: { gateway: "", exa: "exa", usda: "" } });
    expect(target.guardError(fakeChat().chat)).toBe(
      "Add a gateway key in Settings to start a side chat.",
    );

    useSettingsStore.setState({
      keys: { gateway: "gateway-key", exa: "exa", usda: "" },
      defaultModel: "meta/muse-wonder",
    });
    expect(target.guardError(fakeChat().chat)).toBe(
      "That model is unavailable. Pick another model to continue.",
    );

    setKeys();
    useJournalIndex.getState().removePage("page-1");
    expect(target.guardError(fakeChat().chat)).toBe(
      PAGE_SIDE_CHAT_UNAVAILABLE,
    );
  });

  test("flushes edits and sends fresh page context as model-only text", async () => {
    journalContentStore.setState({ cache: { "page-1": "stale body" } });
    let flushCount = 0;
    unregisters.push(
      registerPageFlush(() => {
        flushCount += 1;
        if (flushCount > 1) return;
        journalContentStore.setState({ cache: { "page-1": "flushed body" } });
        useJournalIndex.getState().updatePage("page-1", { tags: ["fresh"] });
      }),
    );

    const target = pageSideChatTarget("page-1") as SideChatTarget;
    const { chat, sent } = fakeChat();

    const error = await target.send(chat, "  Summarize this  ");
    expect(error).toBeNull();
    expect(flushCount).toBe(1);
    expect(sent).toHaveLength(1);

    const first = sent[0];
    expect(first.message.metadata?.displayText).toBe("Summarize this");
    expect(first.options.body?.modelId).toBe("model-1");
    const firstText = textOfMessage(first.message);
    expect(firstText).toContain("<page_context>");
    expect(firstText).toContain("flushed body");
    expect(firstText).not.toContain("stale body");
    expect(firstText).toContain("tags: fresh");
    expect(firstText).toContain("workspace: research");
    expect(firstText).toContain("Summarize this");

    // Edits made while the aside is open refresh the next turn's context.
    journalContentStore.setState({ cache: { "page-1": "edited body" } });
    await target.send(chat, "What changed?");
    expect(sent).toHaveLength(2);
    expect(sent[1].message.metadata?.displayText).toBe("What changed?");
    const secondText = textOfMessage(sent[1].message);
    expect(secondText).toContain("edited body");
    expect(secondText).not.toContain("flushed body");
    expect(secondText).toContain("What changed?");
  });

  test("returns an inline guard error instead of sending when blocked", async () => {
    const target = pageSideChatTarget("page-1") as SideChatTarget;
    const { chat, sent } = fakeChat("streaming");

    expect(await target.send(chat, "Hello")).toBe(
      "Side chat is still replying.",
    );
    expect(sent).toHaveLength(0);
  });

  test("sends the current default model and clears a prior error", async () => {
    useSettingsStore.setState({ defaultModel: "model-2" });
    const target = pageSideChatTarget("page-1") as SideChatTarget;
    const { chat, sent, cleared } = fakeChat("error");

    expect(await target.send(chat, "Hello")).toBeNull();
    expect(cleared()).toBe(1);
    expect(sent[0].options.body?.modelId).toBe("model-2");
  });

  test("creates a transient chat with no visible seed and flushes first", () => {
    let flushed = 0;
    unregisters.push(registerPageFlush(() => { flushed += 1; }));
    const target = pageSideChatTarget("page-1") as SideChatTarget;
    const created = target.create();
    expect(created).not.toBeNull();
    expect(created?.seedCount).toBe(0);
    expect(flushed).toBe(1);
  });
});

describe("page chat agent", () => {
  const preparedFor = async () => {
    const agent = createPageChatAgent();
    const prepareCall = agent.settings.prepareCall;
    expect(prepareCall).toBeDefined();
    return (await prepareCall?.({
      options: { startedAt: 1 },
    } as never)) as {
      instructions: string;
      tools: ToolSet;
      model: { modelId?: string };
    };
  };

  beforeEach(() => {
    setPages(pageMeta());
    setKeys();
  });

  test("has search plus journal_read tools and no write tools when Exa is configured", async () => {
    const prepared = await preparedFor();

    expect(prepared.tools[ExaTools.web]).toBeDefined();
    expect(prepared.tools[ExaTools.news]).toBeDefined();
    expect(prepared.tools[ExaTools.fetch]).toBeDefined();
    expect(prepared.tools[JOURNAL_READ_TOOL_NAME]).toBeDefined();

    for (const dropped of [
      "write_file",
      "edit_file",
      CREATE_TASKS_TOOL_NAME,
      PLAN_TOOL_NAME,
      ASK_USER_TOOL_NAME,
      DONE_TOOL_NAME,
      SHARD_SAVE_TOOL_NAME,
      SHARD_UPDATE_TOOL_NAME,
    ]) {
      expect(prepared.tools[dropped]).toBeUndefined();
    }
    expect(prepared.instructions).toContain(
      "You are in read-only mode. You can read, search, and ask questions, " +
        "but you cannot create, edit, or delete anything.",
    );
    expect(prepared.instructions).not.toContain("No search key is configured");
  });

  test("drops search tools and guides the model when no Exa key is configured", async () => {
    setKeys("");
    const prepared = await preparedFor();

    expect(prepared.tools[ExaTools.web]).toBeUndefined();
    expect(prepared.tools[ExaTools.news]).toBeUndefined();
    expect(prepared.tools[ExaTools.fetch]).toBeUndefined();
    expect(prepared.tools[JOURNAL_READ_TOOL_NAME]).toBeDefined();
    expect(prepared.instructions).toContain(
      "No search key is configured for this session",
    );
  });

  test("uses the live default model for each turn", async () => {
    useSettingsStore.setState({ defaultModel: "model-2" });
    const prepared = await preparedFor();
    expect(prepared.model.modelId).toContain("deepseek/deepseek-v4.1-flash");

    useSettingsStore.setState({ defaultModel: "model-3" });
    const next = await preparedFor();
    expect(next.model.modelId).toContain("openai/gpt-6-luna");
  });

  test("base tool map stays read-only", () => {
    expect(Object.keys(pageChatBaseTools()).sort()).toEqual(
      [
        ExaTools.web,
        ExaTools.news,
        ExaTools.fetch,
        JOURNAL_READ_TOOL_NAME,
      ].sort(),
    );
  });
});

describe("page target host lifecycle", () => {
  beforeEach(() => {
    setPages(pageMeta(), pageMeta({ id: "page-2", title: "Second" }));
    journalContentStore.setState({
      cache: { "page-1": "One", "page-2": "Two" },
    });
    setKeys();
  });

  test("hide on leave preserves, return reopens, switching pages discards, deletion discards", () => {
    const first = pageSideChatTarget("page-1") as SideChatTarget;
    const opened = openSideChatState(null, first, () => first.create());
    const chat = opened.state!.chat;
    expect(chat).toBeDefined();

    const left = hideSideChatState(opened.state);
    expect(left.discarded).toBeNull();
    expect(left.state?.visible).toBe(false);
    expect(left.state?.chat).toBe(chat);

    const returnedTarget = pageSideChatTarget("page-1") as SideChatTarget;
    const returned = syncSideChatTargetState(left.state, returnedTarget);
    expect(returned.discarded).toBeNull();
    expect(returned.state?.chat).toBe(chat);
    expect(returned.state?.visible).toBe(false);

    const reopened = toggleSideChatState(
      returned.state,
      returnedTarget,
      () => returnedTarget.create(),
    );
    expect(reopened.discarded).toBeNull();
    expect(reopened.state?.chat).toBe(chat);
    expect(reopened.state?.visible).toBe(true);
    expect(reopened.state?.focusToken).toBe(1);

    const second = pageSideChatTarget("page-2") as SideChatTarget;
    const switched = syncSideChatTargetState(reopened.state, second);
    expect(switched.state).toBeNull();
    expect(switched.discarded).toBe(chat);

    const openedSecond = openSideChatState(null, second, () => second.create());
    const secondChat = openedSecond.state!.chat;
    useJournalIndex.getState().removePage("page-2");
    const deleted = syncSideChatTargetState(openedSecond.state, "page:page-2");
    expect(deleted.state).toBeNull();
    expect(deleted.discarded).toBe(secondChat);
    expect(pageSideChatTarget("page-2")).toBeNull();
  });

  test("opening another page target discards the current aside", () => {
    const first = pageSideChatTarget("page-1") as SideChatTarget;
    const second = pageSideChatTarget("page-2") as SideChatTarget;
    const opened = openSideChatState(null, first, () => first.create());
    const firstChat = opened.state!.chat;

    const next = openSideChatState(opened.state, second, () => second.create());
    expect(next.discarded).toBe(firstChat);
    expect(next.state?.target.key).toBe("page:page-2");
    expect(next.state?.chat).not.toBe(firstChat);
  });
});

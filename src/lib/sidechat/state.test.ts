import { describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { SideChatTarget } from "./types";
import {
  discardSideChatState,
  hideSideChatState,
  openSideChatState,
  showSideChatState,
  syncSideChatTargetState,
  toggleSideChatState,
} from "./state";

const makeTarget = (
  key: string,
  overrides: Partial<SideChatTarget> = {},
) => {
  const chats: Chat<ChatUIMessage>[] = [];
  const target: SideChatTarget = {
    key,
    title: "Side chat",
    subtitle: "Thread",
    placeholder: "Ask a question…",
    starters: [],
    fallbackModelId: "model-1",
    readOnly: true,
    emptyHint: "",
    isAvailable: () => true,
    create: () => {
      const chat = new Chat<ChatUIMessage>({
        id: `${key}:${chats.length}`,
      });
      chats.push(chat);
      return { chat, seedCount: chats.length };
    },
    guardError: () => null,
    send: async () => null,
    ...overrides,
  };
  return { target, chats };
};

describe("side chat state transitions", () => {
  test("opens fresh, then reuses the same target and refocuses it", () => {
    const { target, chats } = makeTarget("session:a");

    const opened = openSideChatState(null, target, () => target.create());
    expect(opened.discarded).toBeNull();
    expect(opened.state).toMatchObject({
      target,
      seedCount: 1,
      visible: true,
      focusToken: 0,
      error: null,
    });
    expect(opened.state?.chat).toBe(chats[0]);

    const reused = openSideChatState(
      opened.state,
      target,
      () => target.create(),
    );
    expect(reused.discarded).toBeNull();
    expect(reused.state?.chat).toBe(chats[0]);
    expect(reused.state?.visible).toBe(true);
    expect(reused.state?.focusToken).toBe(1);
    expect(chats).toHaveLength(1);
  });

  test("hide preserves the chat; show reopens it and bumps focus", () => {
    const { target, chats } = makeTarget("session:a");
    const opened = openSideChatState(null, target, () => target.create());

    const hidden = hideSideChatState(opened.state);
    expect(hidden.discarded).toBeNull();
    expect(hidden.state?.chat).toBe(chats[0]);
    expect(hidden.state?.visible).toBe(false);
    expect(hidden.state?.focusToken).toBe(0);

    const hiddenAgain = hideSideChatState(hidden.state);
    expect(hiddenAgain.state).toBe(hidden.state);

    const shown = showSideChatState(hidden.state);
    expect(shown.state?.chat).toBe(chats[0]);
    expect(shown.state?.visible).toBe(true);
    expect(shown.state?.focusToken).toBe(1);
  });

  test("toggle opens fresh, hides while visible, and reopens while hidden", () => {
    const { target, chats } = makeTarget("session:a");

    const fresh = toggleSideChatState(null, target, () => target.create());
    expect(fresh.state?.chat).toBe(chats[0]);
    expect(fresh.state?.visible).toBe(true);

    const hidden = toggleSideChatState(fresh.state, target, () =>
      target.create(),
    );
    expect(hidden.state?.chat).toBe(chats[0]);
    expect(hidden.state?.visible).toBe(false);

    const shown = toggleSideChatState(hidden.state, target, () =>
      target.create(),
    );
    expect(shown.state?.chat).toBe(chats[0]);
    expect(shown.state?.visible).toBe(true);
    expect(shown.state?.focusToken).toBe(1);
    expect(chats).toHaveLength(1);
  });

  test("a different target discards the old chat and creates a new one", () => {
    const a = makeTarget("session:a");
    const b = makeTarget("session:b");
    const openedA = openSideChatState(null, a.target, () => a.target.create());

    const openedB = openSideChatState(openedA.state, b.target, () =>
      b.target.create(),
    );
    expect(openedB.discarded).toBe(a.chats[0]);
    expect(openedB.state?.target.key).toBe("session:b");
    expect(openedB.state?.chat).toBe(b.chats[0]);

    const toggled = toggleSideChatState(openedB.state, a.target, () =>
      a.target.create(),
    );
    expect(toggled.discarded).toBe(b.chats[0]);
    expect(toggled.state?.chat).toBe(a.chats[1]);
  });

  test("discard clears state and returns the transient chat for teardown", () => {
    const { target, chats } = makeTarget("session:a");
    const opened = openSideChatState(null, target, () => target.create());
    const discarded = discardSideChatState(opened.state);
    expect(discarded.state).toBeNull();
    expect(discarded.discarded).toBe(chats[0]);
    expect(discardSideChatState(null)).toEqual({
      state: null,
      discarded: null,
    });
  });

  test("leaving hides and keeps the same target; returning reopens the same chat", () => {
    const { target, chats } = makeTarget("session:a");
    const opened = openSideChatState(null, target, () => target.create());

    // Leave the page: hide only, then the page sync keeps the same target.
    const left = hideSideChatState(opened.state);
    const returned = syncSideChatTargetState(left.state, "session:a");
    expect(returned.discarded).toBeNull();
    expect(returned.state).toBe(left.state);
    expect(returned.state?.visible).toBe(false);

    const reopened = toggleSideChatState(returned.state, target, () =>
      target.create(),
    );
    expect(reopened.discarded).toBeNull();
    expect(reopened.state?.chat).toBe(chats[0]);
    expect(reopened.state?.visible).toBe(true);
    expect(chats).toHaveLength(1);
  });

  test("switching sessions discards even a hidden aside from the old session", () => {
    const a = makeTarget("session:a");
    const opened = openSideChatState(null, a.target, () => a.target.create());
    const hidden = hideSideChatState(opened.state);

    const switched = syncSideChatTargetState(hidden.state, "session:b");
    expect(switched.state).toBeNull();
    expect(switched.discarded).toBe(a.chats[0]);

    const unavailable = syncSideChatTargetState(opened.state, null);
    expect(unavailable.state).toBeNull();
    expect(unavailable.discarded).toBe(a.chats[0]);
  });

  test("a target that becomes unavailable is discarded on sync or open", () => {
    let available = true;
    const { target, chats } = makeTarget("session:a", {
      isAvailable: () => available,
    });
    const opened = openSideChatState(null, target, () => target.create());
    expect(opened.state).not.toBeNull();

    available = false;
    const synced = syncSideChatTargetState(opened.state, "session:a");
    expect(synced.state).toBeNull();
    expect(synced.discarded).toBe(chats[0]);

    const recreated = openSideChatState(
      opened.state,
      target,
      () => target.create(),
    );
    expect(recreated.state).toBeNull();
    expect(recreated.discarded).toBe(chats[0]);
    expect(chats).toHaveLength(1);
  });

  test("same-key sync refreshes target metadata without discarding the chat", () => {
    const first = makeTarget("session:a");
    const opened = openSideChatState(null, first.target, () =>
      first.target.create(),
    );
    const hidden = hideSideChatState(opened.state);

    const updated = makeTarget("session:a", {
      title: "Updated side chat",
      subtitle: "Updated thread",
      placeholder: "Updated placeholder",
      starters: ["New starter"],
      fallbackModelId: "model-2",
      emptyHint: "New hint",
    });
    const synced = syncSideChatTargetState(hidden.state, updated.target);
    expect(synced.discarded).toBeNull();
    expect(synced.state?.chat).toBe(first.chats[0]);
    expect(synced.state?.visible).toBe(false);
    expect(synced.state?.focusToken).toBe(hidden.state?.focusToken);
    expect(synced.state?.target).toBe(updated.target);
    expect(synced.state?.target.title).toBe("Updated side chat");
    expect(synced.state?.target.subtitle).toBe("Updated thread");
    expect(synced.state?.target.placeholder).toBe("Updated placeholder");
    expect(synced.state?.target.fallbackModelId).toBe("model-2");

    // Re-syncing identical metadata keeps the exact state (no render loop).
    const again = syncSideChatTargetState(synced.state, updated.target);
    expect(again.state).toBe(synced.state);
    expect(again.discarded).toBeNull();
  });

  test("same-key show refreshes target metadata and still refocuses", () => {
    const first = makeTarget("session:a");
    const opened = openSideChatState(null, first.target, () =>
      first.target.create(),
    );
    const hidden = hideSideChatState(opened.state);
    const updated = makeTarget("session:a", { title: "Live title" });

    const shown = showSideChatState(hidden.state, updated.target);
    expect(shown.discarded).toBeNull();
    expect(shown.state?.chat).toBe(first.chats[0]);
    expect(shown.state?.visible).toBe(true);
    expect(shown.state?.focusToken).toBe(1);
    expect(shown.state?.target).toBe(updated.target);
  });

  test("same-key toggle refreshes target metadata while hiding or showing", () => {
    const first = makeTarget("session:a");
    const opened = openSideChatState(null, first.target, () =>
      first.target.create(),
    );
    const updated = makeTarget("session:a", { title: "Live title" });

    const hidden = toggleSideChatState(opened.state, updated.target, () =>
      updated.target.create(),
    );
    expect(hidden.discarded).toBeNull();
    expect(hidden.state?.chat).toBe(first.chats[0]);
    expect(hidden.state?.visible).toBe(false);
    expect(hidden.state?.target).toBe(updated.target);

    const shown = toggleSideChatState(hidden.state, first.target, () =>
      first.target.create(),
    );
    expect(shown.discarded).toBeNull();
    expect(shown.state?.chat).toBe(first.chats[0]);
    expect(shown.state?.visible).toBe(true);
    expect(shown.state?.target).toBe(first.target);
  });

  test("a same-key target that reports unavailable is discarded on sync", () => {
    const first = makeTarget("session:a");
    const opened = openSideChatState(null, first.target, () =>
      first.target.create(),
    );
    const unavailable = makeTarget("session:a", {
      isAvailable: () => false,
    });

    const synced = syncSideChatTargetState(opened.state, unavailable.target);
    expect(synced.state).toBeNull();
    expect(synced.discarded).toBe(first.chats[0]);
  });

  test("a target whose builder returns null leaves no aside", () => {
    const { target } = makeTarget("session:a", { create: () => null });
    expect(openSideChatState(null, target, () => target.create())).toEqual({
      state: null,
      discarded: null,
    });
  });
});

import type { Chat } from "@ai-sdk/react";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { SideChatCreated, SideChatState, SideChatTarget } from "./types";

/** A pure state change plus any transient chat whose lifecycle just ended. */
export interface SideChatTransition {
  state: SideChatState | null;
  /** This chat must be stopped and disposed by the caller. */
  discarded: Chat<ChatUIMessage> | null;
}

const unchanged = (state: SideChatState | null): SideChatTransition => ({
  state,
  discarded: null,
});

const discard = (state: SideChatState | null): SideChatTransition => ({
  state: null,
  discarded: state?.chat ?? null,
});

const fresh = (
  created: SideChatCreated,
  target: SideChatTarget,
  previous: SideChatState | null,
): SideChatTransition => ({
  state: {
    target,
    chat: created.chat,
    seedCount: created.seedCount,
    visible: true,
    focusToken: 0,
    error: null,
  },
  discarded: previous?.chat ?? null,
});

/** Show the current aside again and ask its input to take focus. */
export const showSideChatState = (
  state: SideChatState | null,
): SideChatTransition => {
  if (!state) return unchanged(state);
  return {
    state: {
      ...state,
      visible: true,
      focusToken: state.focusToken + 1,
    },
    discarded: null,
  };
};

/** Hide the dock without ending the transient chat or losing its state. */
export const hideSideChatState = (
  state: SideChatState | null,
): SideChatTransition => {
  if (!state || !state.visible) return unchanged(state);
  return {
    state: { ...state, visible: false },
    discarded: null,
  };
};

/** Discard the aside and end its transient chat. */
export const discardSideChatState = (
  state: SideChatState | null,
): SideChatTransition => discard(state);

/**
 * Open a target: reuse and refocus an aside already keyed to it, or discard
 * the old one and build a fresh transient chat for the new target.
 */
export const openSideChatState = (
  state: SideChatState | null,
  target: SideChatTarget,
  create: () => SideChatCreated | null,
): SideChatTransition => {
  if (!target.isAvailable()) return discard(state);

  if (
    state &&
    state.target.key === target.key &&
    state.target.isAvailable()
  ) {
    return {
      state: {
        ...state,
        target,
        visible: true,
        focusToken: state.focusToken + 1,
      },
      discarded: null,
    };
  }

  const created = create();
  if (!created) return discard(state);
  return fresh(created, target, state);
};

/**
 * Top-bar toggle: fresh open when nothing matches, hide while visible, or
 * reopen the existing aside and focus its input.
 */
export const toggleSideChatState = (
  state: SideChatState | null,
  target: SideChatTarget,
  create: () => SideChatCreated | null,
): SideChatTransition => {
  if (!target.isAvailable()) return discard(state);

  if (
    state &&
    state.target.key === target.key &&
    state.target.isAvailable()
  ) {
    return state.visible
      ? hideSideChatState(state)
      : showSideChatState(state);
  }

  return openSideChatState(state, target, create);
};

/**
 * Reconcile the page's active target key: a matching target keeps its aside
 * (hidden or visible), while a different or missing target discards it.
 */
export const syncSideChatTargetState = (
  state: SideChatState | null,
  targetKey: string | null,
): SideChatTransition => {
  if (!state) return unchanged(state);
  if (!targetKey) return discard(state);
  if (state.target.key !== targetKey) return discard(state);
  if (!state.target.isAvailable()) return discard(state);
  return unchanged(state);
};

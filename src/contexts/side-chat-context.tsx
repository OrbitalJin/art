import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Chat } from "@ai-sdk/react";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { SideChatState, SideChatTarget } from "@/lib/sidechat/types";
import {
  discardSideChatState,
  hideSideChatState,
  openSideChatState,
  showSideChatState,
  syncSideChatTargetState,
  toggleSideChatState,
  type SideChatTransition,
} from "@/lib/sidechat/state";

interface SideChatValues {
  sideChat: SideChatState | null;
  /** Open a target fresh or reuse it, showing the dock and focusing aside. */
  openSideChat: (
    target: SideChatTarget,
    options?: { question?: string },
  ) => void;
  /** Top-bar toggle: fresh open, hide without discarding, or reopen. */
  toggleSideChat: (target: SideChatTarget) => void;
  /** Show an existing aside, refreshing same-key metadata, and focus it. */
  showSideChat: (target?: SideChatTarget) => void;
  /** Hide the dock without discarding the transient aside. */
  hideSideChat: () => void;
  /** Refresh a same-key target's metadata or discard a changed/missing one. */
  syncSideChatTarget: (
    target: SideChatTarget | string | null,
  ) => void;
  sendSideChat: (text: string) => boolean;
  stopSideChat: () => void;
  /** Discard the aside and tear down its transient chat. */
  discardSideChat: () => void;
}

const SideChatContext = createContext<SideChatValues | null>(null);

/**
 * App-level owner of the ephemeral side chat. It lives above the routes and
 * independently of ChatProvider, scoped by target key rather than session id.
 * Open/visibility and the transcript are transient; only the shared dock width
 * persists (in the UI state store).
 */
export const SideChatProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [sideChat, setSideChat] = useState<SideChatState | null>(null);
  const sideChatRef = useRef<SideChatState | null>(null);
  const sideChatEpochRef = useRef(0);

  const commit = useCallback((next: SideChatState | null) => {
    sideChatRef.current = next;
    setSideChat(next);
  }, []);

  const teardownChat = useCallback((chat: Chat<ChatUIMessage>) => {
    // Teardown is best effort; a discarded aside never touches session state.
    void (async () => {
      try {
        await chat.stop();
      } catch (error) {
        console.error("Side chat stop failed", error);
      }
      try {
        await chat.dispose();
      } catch (error) {
        console.error("Side chat dispose failed", error);
      }
    })();
  }, []);

  const applyTransition = useCallback(
    (
      transition: SideChatTransition,
      previous: SideChatState | null,
    ) => {
      const previousChat = previous?.chat ?? null;
      const nextChat = transition.state?.chat ?? null;
      if (nextChat !== previousChat) {
        sideChatEpochRef.current += 1;
      }
      if (transition.discarded) {
        teardownChat(transition.discarded);
      }
      if (transition.state !== previous) {
        commit(transition.state);
      }
    },
    [commit, teardownChat],
  );

  const sendSideChatText = useCallback(
    (side: SideChatState, text: string, epoch: number): boolean => {
      const trimmed = text.trim();
      if (!trimmed) return false;

      const isCurrent = () =>
        sideChatRef.current?.chat === side.chat &&
        sideChatEpochRef.current === epoch;

      const guard = side.target.guardError(side.chat);
      if (guard) {
        const current = sideChatRef.current;
        if (current && isCurrent()) {
          commit({ ...current, error: guard });
        }
        return false;
      }

      const current = sideChatRef.current;
      if (current && isCurrent() && current.error !== null) {
        commit({ ...current, error: null });
      }

      void side.target.send(side.chat, trimmed).then((error) => {
        if (!error || !isCurrent()) return;
        const latest = sideChatRef.current;
        if (latest) commit({ ...latest, error });
      });
      return true;
    },
    [commit],
  );

  const openSideChat = useCallback(
    (target: SideChatTarget, options?: { question?: string }) => {
      const previous = sideChatRef.current;
      const transition = openSideChatState(previous, target, () =>
        target.create(),
      );
      applyTransition(transition, previous);
      const next = transition.state;
      if (next && options?.question?.trim()) {
        sendSideChatText(next, options.question, sideChatEpochRef.current);
      }
    },
    [applyTransition, sendSideChatText],
  );

  const toggleSideChat = useCallback(
    (target: SideChatTarget) => {
      const previous = sideChatRef.current;
      const transition = toggleSideChatState(previous, target, () =>
        target.create(),
      );
      applyTransition(transition, previous);
    },
    [applyTransition],
  );

  const showSideChat = useCallback(
    (target?: SideChatTarget) => {
      const previous = sideChatRef.current;
      if (!previous) return;
      applyTransition(showSideChatState(previous, target), previous);
    },
    [applyTransition],
  );

  const hideSideChat = useCallback(() => {
    const previous = sideChatRef.current;
    if (!previous) return;
    applyTransition(hideSideChatState(previous), previous);
  }, [applyTransition]);

  const syncSideChatTarget = useCallback(
    (target: SideChatTarget | string | null) => {
      const previous = sideChatRef.current;
      const transition = syncSideChatTargetState(previous, target);
      applyTransition(transition, previous);
    },
    [applyTransition],
  );

  const discardSideChat = useCallback(() => {
    const previous = sideChatRef.current;
    if (!previous) return;
    applyTransition(discardSideChatState(previous), previous);
  }, [applyTransition]);

  const sendSideChat = useCallback(
    (text: string): boolean => {
      const current = sideChatRef.current;
      if (!current) return false;
      return sendSideChatText(current, text, sideChatEpochRef.current);
    },
    [sendSideChatText],
  );

  const stopSideChat = useCallback(() => {
    const current = sideChatRef.current;
    if (!current) return;
    void current.chat.stop().catch((error) => {
      console.error("Side chat stop failed", error);
    });
  }, []);

  useEffect(
    () => () => {
      sideChatEpochRef.current += 1;
      const current = sideChatRef.current;
      sideChatRef.current = null;
      if (current) teardownChat(current.chat);
    },
    [teardownChat],
  );

  const value = useMemo(
    () => ({
      sideChat,
      openSideChat,
      toggleSideChat,
      showSideChat,
      hideSideChat,
      syncSideChatTarget,
      sendSideChat,
      stopSideChat,
      discardSideChat,
    }),
    [
      sideChat,
      openSideChat,
      toggleSideChat,
      showSideChat,
      hideSideChat,
      syncSideChatTarget,
      sendSideChat,
      stopSideChat,
      discardSideChat,
    ],
  );

  return (
    <SideChatContext.Provider value={value}>
      {children}
    </SideChatContext.Provider>
  );
};

export const useSideChat = () => {
  const context = useContext(SideChatContext);
  if (!context) {
    throw new Error("useSideChat must be used within SideChatProvider");
  }
  return context;
};

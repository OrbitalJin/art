import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Chat, useChat } from "@ai-sdk/react";
import { toast } from "sonner";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSession, sessionDataStore } from "@/lib/store/session/data-store";
import { appendMessage, revertMessage } from "@/lib/store/session/commands";
import type { ChatAttachment } from "@/lib/store/session/types";
import { toPersistedAttachment } from "@/lib/upload/pocketbase";
import {
  parseJournalRefIds,
  stripJournalRefs,
  type JournalRef,
} from "@/lib/journal/ref";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useDraft, useDraftStore } from "@/lib/store/use-draft-store";
import {
  IDLE_CHAT,
  chatFor,
  ensureSessionChat,
  isAwaitingApproval,
  isBusy,
  lastStatusFor,
} from "@/lib/ai/chat/session-chat";
import { sendToChat, userParts } from "@/lib/ai/chat/send";
import {
  createSideChat,
  seedSideChatMessages,
  sendSideChatTurn,
  sideChatGuardError,
} from "@/lib/ai/chat/sidechat";
import {
  attachmentsOf,
  hasPendingApproval,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";

interface ChatInputValues {
  prompt: string;
  setPrompt: (value: string) => void;
  attachments: ChatAttachment[];
  removeAttachment: (id: string) => void;
  clearAttachments: () => void;
  sendMessage: (
    text: string,
    attachments?: ChatAttachment[],
  ) => Promise<void>;
}

interface ChatMessagesValues {
  messages: ChatUIMessage[];
  editMessage: (messageId: string, text: string) => void;
}

export interface SavedRailState {
  open: boolean;
  section: string | null;
  pinned?: boolean;
}

export interface SideChatState {
  sessionId: string;
  chat: Chat<ChatUIMessage>;
  /** Seed messages are hidden context; turns start after this index. */
  seedCount: number;
  /** The floating rail state to restore on an explicit close. */
  savedRail: SavedRailState;
  /** Bumped when the aside input should take focus again. */
  focusToken: number;
  /** Inline send error; stream errors come from the chat itself. */
  error: string | null;
}

interface SideChatValues {
  sideChat: SideChatState | null;
  openSideChat: (input: {
    savedRail: SavedRailState;
    question?: string;
  }) => Promise<void>;
  sendSideChat: (text: string) => boolean;
  stopSideChat: () => void;
  discardSideChat: () => SavedRailState | null;
}

const ChatInputContext = createContext<ChatInputValues | null>(null);
const ChatMessagesContext = createContext<ChatMessagesValues | null>(null);
const SideChatContext = createContext<SideChatValues | null>(null);

/** Resolve the reference tokens in a draft to the entries that still exist. */
const resolveRefs = (text: string): JournalRef[] => {
  const get = useJournalIndex.getState().getPage;
  return parseJournalRefIds(text).flatMap((id) => {
    const page = get(id);
    return page ? [{ id: page.id, title: page.title }] : [];
  });
};

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const activeId = useSessionIndex((state) => state.activeId);
  const activeMeta = useSessionIndex((state) =>
    state.sessions.find((s) => s.id === state.activeId),
  );
  const sessionData = useSession(activeId);

  const draft = useDraft(activeId);
  const prompt = draft.prompt;
  const attachments = draft.attachments;

  const chat =
    activeId && activeMeta ? chatFor(activeId, activeMeta) : IDLE_CHAT;
  const { messages: uiMessages, status: chatStatus } = useChat({ chat });

  useEffect(() => {
    if (!activeId || !activeMeta) return;
    void ensureSessionChat(activeId, activeMeta);
  }, [activeId, activeMeta]);

  const setPrompt = useCallback(
    (value: string) => {
      if (activeId) useDraftStore.getState().setPrompt(activeId, value);
    },
    [activeId],
  );

  const removeAttachment = useCallback(
    (id: string) => {
      if (activeId) useDraftStore.getState().removeAttachment(activeId, id);
    },
    [activeId],
  );

  const clearAttachments = useCallback(() => {
    if (activeId) useDraftStore.getState().clearAttachments(activeId);
  }, [activeId]);

  const sendMessage = useCallback(
    async (text: string, sendAttachments?: ChatAttachment[]) => {
      if (!activeId || !activeMeta) return;
      if (activeMeta.pendingApproval || isAwaitingApproval(activeId)) {
        toast.info("Resolve the pending approval first");
        return;
      }
      const body = stripJournalRefs(text);
      if (!body.trim() && !(sendAttachments && sendAttachments.length)) {
        toast.warning("Please enter a message");
        return;
      }
      const messageAttachments = sendAttachments
        ?.filter((a) => a.status === undefined || a.status === "done")
        .map(toPersistedAttachment);
      const persistedAttachments = messageAttachments?.length
        ? messageAttachments
        : undefined;
      const refs = resolveRefs(text);
      useDraftStore.getState().clear(activeId);
      await sendToChat(activeId, activeMeta, {
        text: body,
        attachments: persistedAttachments,
        refs: refs.length ? refs : undefined,
      });
    },
    [activeId, activeMeta],
  );

  const editMessage = useCallback(
    async (messageId: string, text: string) => {
      if (!activeId || !activeMeta) return;

      const status = chatFor(activeId, activeMeta).status;
      if (status === "submitted" || status === "streaming") {
        toast.info("This session is already generating");
        return;
      }
      if (activeMeta.pendingApproval || isAwaitingApproval(activeId)) {
        toast.info("Resolve the pending approval first");
        return;
      }

      if (!text.trim()) {
        toast.warning("Please enter a message");
        return;
      }

      const existing = sessionDataStore
        .getState()
        .cache[activeId]?.messages.find((m) => m.id === messageId);
      const existingAttachments = existing ? attachmentsOf(existing) : undefined;
      const existingRefs = existing?.metadata?.refs;

      await revertMessage(activeId, messageId);
      // Reverting resyncs an existing chat; make sure one exists before the
      // new user message is appended, or hydration would add it twice.
      await ensureSessionChat(activeId, activeMeta);

      const id = crypto.randomUUID();
      await appendMessage(activeId, {
        id,
        role: "user",
        parts: userParts(text, existingAttachments),
        metadata: {
          createdAt: Date.now(),
          displayText: text,
          attachments: existingAttachments,
          refs: existingRefs,
        },
      });
      useDraftStore.getState().clear(activeId);
      await sendToChat(activeId, activeMeta, {
        id,
        text,
        attachments: existingAttachments,
        refs: existingRefs,
      });
    },
    [activeId, activeMeta],
  );

  const messages = useMemo(() => {
    if (!activeId) return [];
    const stored = sessionData?.messages ?? [];

    // The chat hydrates asynchronously; the persisted transcript is the truth
    // until it has messages.
    if (uiMessages.length === 0) return stored;

    const live = chatStatus === "submitted" || chatStatus === "streaming";
    const lastStatus = lastStatusFor(activeId);

    return uiMessages.flatMap((message, index) => {
      if (message.role === "system") return [];
      const isLast = index === uiMessages.length - 1;
      const status =
        isLast && message.role === "assistant"
          ? live
            ? ("streaming" as const)
            : (lastStatus ?? undefined)
          : undefined;
      if (status === undefined) return [message];
      return [
        { ...message, metadata: { ...message.metadata, status } },
      ] satisfies ChatUIMessage[];
    });
  }, [activeId, uiMessages, sessionData, chatStatus]);

  const [sideChat, setSideChat] = useState<SideChatState | null>(null);
  const sideChatRef = useRef<SideChatState | null>(null);
  const sideChatEpochRef = useRef(0);

  const updateSideChat = useCallback((next: SideChatState | null) => {
    sideChatRef.current = next;
    setSideChat(next);
  }, []);

  const discardSideChat = useCallback((): SavedRailState | null => {
    sideChatEpochRef.current += 1;
    const current = sideChatRef.current;
    if (!current) return null;

    sideChatRef.current = null;
    setSideChat(null);
    const saved = current.savedRail;
    // Teardown is best effort; a closed side chat never touches session state.
    void (async () => {
      try {
        await current.chat.stop();
      } catch (error) {
        console.error("Side chat stop failed", error);
      }
      try {
        await current.chat.dispose();
      } catch (error) {
        console.error("Side chat dispose failed", error);
      }
    })();
    return saved;
  }, []);

  // A side chat belongs to one session only; switching sessions discards it.
  useEffect(() => {
    const current = sideChatRef.current;
    if (current && current.sessionId !== activeId) void discardSideChat();
  }, [activeId, discardSideChat]);

  useEffect(
    () => () => {
      void discardSideChat();
    },
    [discardSideChat],
  );

  const sendSideChatText = useCallback(
    (side: SideChatState, text: string, epoch: number): boolean => {
      const trimmed = text.trim();
      if (!trimmed) return false;

      const isCurrent = () =>
        sideChatRef.current === side &&
        sideChatEpochRef.current === epoch;

      const guard = sideChatGuardError(side.chat, side.sessionId);
      if (guard) {
        if (isCurrent()) updateSideChat({ ...side, error: guard });
        return false;
      }

      if (side.error !== null && isCurrent()) {
        updateSideChat({ ...side, error: null });
      }

      void sendSideChatTurn(side.chat, side.sessionId, trimmed).then((error) => {
        if (!error) return;
        const current = sideChatRef.current;
        if (current !== side || sideChatEpochRef.current !== epoch) return;
        updateSideChat({ ...current, error });
      });
      return true;
    },
    [updateSideChat],
  );

  const openSideChat = useCallback(
    async ({
      savedRail,
      question,
    }: {
      savedRail: SavedRailState;
      question?: string;
    }) => {
      if (!activeId || !activeMeta) return;
      const sessionId = activeId;
      const existing = sideChatRef.current;

      // Keep an active side chat; only refocus it and send into it.
      if (existing && existing.sessionId === sessionId) {
        const next = {
          ...existing,
          focusToken: existing.focusToken + 1,
        };
        updateSideChat(next);
        if (question?.trim()) {
          sendSideChatText(next, question, sideChatEpochRef.current);
        }
        return;
      }

      if (existing) discardSideChat();

      const epoch = sideChatEpochRef.current + 1;
      sideChatEpochRef.current = epoch;

      const mainBusy =
        chatStatus === "submitted" ||
        chatStatus === "streaming" ||
        isBusy(chat);
      const pendingApproval =
        Boolean(activeMeta.pendingApproval) ||
        (activeId ? isAwaitingApproval(activeId) : false) ||
        messages.some(hasPendingApproval);
      const seed = seedSideChatMessages(messages, {
        busy: mainBusy,
        pendingApproval,
      });

      // The snapshot or an open could race a session switch or close.
      if (
        sideChatEpochRef.current !== epoch ||
        useSessionIndex.getState().activeId !== sessionId
      ) {
        return;
      }

      const side: SideChatState = {
        sessionId,
        chat: createSideChat({ sessionId, meta: activeMeta, seed }),
        seedCount: seed.length,
        savedRail,
        focusToken: 0,
        error: null,
      };
      updateSideChat(side);
      if (question?.trim()) {
        sendSideChatText(side, question, epoch);
      }
    },
    [
      activeId,
      activeMeta,
      chatStatus,
      chat,
      messages,
      updateSideChat,
      discardSideChat,
      sendSideChatText,
    ],
  );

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

  const sideChatValue = useMemo(
    () => ({
      sideChat,
      openSideChat,
      sendSideChat,
      stopSideChat,
      discardSideChat,
    }),
    [
      sideChat,
      openSideChat,
      sendSideChat,
      stopSideChat,
      discardSideChat,
    ],
  );

  const inputValue = useMemo(
    () => ({
      prompt,
      setPrompt,
      attachments,
      removeAttachment,
      clearAttachments,
      sendMessage,
    }),
    [
      prompt,
      setPrompt,
      attachments,
      removeAttachment,
      clearAttachments,
      sendMessage,
    ],
  );

  const messagesValue = useMemo(
    () => ({
      messages,
      editMessage,
    }),
    [messages, editMessage],
  );

  return (
    <ChatMessagesContext.Provider value={messagesValue}>
      <ChatInputContext.Provider value={inputValue}>
        <SideChatContext.Provider value={sideChatValue}>
          {children}
        </SideChatContext.Provider>
      </ChatInputContext.Provider>
    </ChatMessagesContext.Provider>
  );
};

export const useChatInput = () => {
  const context = useContext(ChatInputContext);
  if (!context) {
    throw new Error("useChatInput must be used within ChatProvider");
  }
  return context;
};

export const useChatMessages = () => {
  const context = useContext(ChatMessagesContext);
  if (!context) {
    throw new Error("useChatMessages must be used within ChatProvider");
  }
  return context;
};

export const useSideChat = () => {
  const context = useContext(SideChatContext);
  if (!context) {
    throw new Error("useSideChat must be used within ChatProvider");
  }
  return context;
};

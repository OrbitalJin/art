import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";
import { useChat } from "@ai-sdk/react";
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
import { quickTurnFor } from "@/lib/store/session/scope";
import { memoryOn, sessionMemoryEnabled } from "@/lib/memory/mode";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useDraft, useDraftStore } from "@/lib/store/use-draft-store";
import {
  IDLE_CHAT,
  chatFor,
  ensureSessionChat,
  isAwaitingApproval,
  lastStatusFor,
} from "@/lib/ai/chat/session-chat";
import { sendToChat, userParts } from "@/lib/ai/chat/send";
import {
  attachmentsOf,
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

const ChatInputContext = createContext<ChatInputValues | null>(null);
const ChatMessagesContext = createContext<ChatMessagesValues | null>(null);

/** Resolve the reference tokens in a draft to the entries that still exist. */
const resolveRefs = (text: string): JournalRef[] => {
  const get = useJournalIndex.getState().getPage;
  return parseJournalRefIds(text).flatMap((id) => {
    const page = get(id);
    return page ? [{ id: page.id, title: page.title }] : [];
  });
};

/** A leading `?` asks for a quick answer: no planning and no tool loop. */
const QUICK_PREFIX = /^\s*\?\s*/;

const takeQuick = (text: string) =>
  QUICK_PREFIX.test(text)
    ? { text: text.replace(QUICK_PREFIX, ""), quick: true }
    : { text, quick: false };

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
      const { text: body, quick } = takeQuick(stripJournalRefs(text));
      if (!body.trim() && !(sendAttachments && sendAttachments.length)) {
        toast.warning("Please enter a message");
        return;
      }
      // A session with nothing in scope has no tools to act with, unless its
      // memory memory is on: capture is an action of its own.
      const settings = useSettingsStore.getState();
      const memoryEnabled = memoryOn(
        settings.memoryMode,
        sessionMemoryEnabled(activeMeta, settings.memoryNewSessions),
      );
      const quickTurn = quickTurnFor(quick, activeMeta, memoryEnabled);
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
        quick: quickTurn,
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

      const { text: body, quick } = takeQuick(text);
      if (!body.trim()) {
        toast.warning("Please enter a message");
        return;
      }
      const settings = useSettingsStore.getState();
      const memoryEnabled = memoryOn(
        settings.memoryMode,
        sessionMemoryEnabled(activeMeta, settings.memoryNewSessions),
      );
      const quickTurn = quickTurnFor(quick, activeMeta, memoryEnabled);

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
        parts: userParts(body, existingAttachments),
        metadata: {
          createdAt: Date.now(),
          displayText: body,
          attachments: existingAttachments,
          refs: existingRefs,
        },
      });
      useDraftStore.getState().clear(activeId);
      await sendToChat(activeId, activeMeta, {
        id,
        text: body,
        quick: quickTurn,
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
        {children}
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

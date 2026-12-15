import { Chat } from "@ai-sdk/react";
import {
  DirectChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type ChatTransport,
} from "ai";
import { useStreamStore } from "@/lib/store/use-stream-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { MessageStatus, SessionMeta } from "@/lib/store/session/types";
import { toolCallsOf } from "@/lib/store/session/types";
import { createSessionAgent, type TurnOptions } from "./agent";
import { uiToLegacy, type ChatUIMessage } from "./message-adapter";
import { readChatMessages, saveFinishedTurn } from "./persistence";

export interface SessionChatState {
  /** Per-turn inputs the transport hands to `prepareCall`. */
  turn: TurnOptions;
  /** The result of the last finished turn, for the transcript's marker. */
  lastStatus: MessageStatus | null;
  hydrated: boolean;
  hydrating: Promise<void> | null;
  unsubscribes: Array<() => void>;
}

/** One chat instance plus the mutable state its callbacks close over. */
export interface SessionChat {
  chat: Chat<ChatUIMessage>;
  state: SessionChatState;
}

const sessions = new Map<string, SessionChat>();

/** `useChat` needs a chat even before a session exists. Never sent to. */
export const IDLE_CHAT = new Chat<ChatUIMessage>({ id: "__idle" });

export const isBusy = (chat: Chat<ChatUIMessage>): boolean =>
  chat.status === "submitted" || chat.status === "streaming";

/**
 * Mirror the live turn into the stream store the composer, rail, and sidebar
 * read. The SDK chat is the source of truth; this is display state only.
 */
const syncStream = (
  sessionId: string,
  chat: Chat<ChatUIMessage>,
  state: SessionChatState,
): void => {
  const last = chat.messages[chat.messages.length - 1];
  const lastAssistant = last?.role === "assistant" ? last : null;

  if (!isBusy(chat)) {
    useStreamStore.getState().end(sessionId);
    return;
  }

  const legacy = lastAssistant
    ? uiToLegacy(lastAssistant, { status: "streaming" })
    : null;
  const parts = legacy?.parts ?? [];
  const streams = useStreamStore.getState().streams;
  const messageId = lastAssistant?.id ?? "";

  if (
    !streams[sessionId] ||
    (messageId && streams[sessionId].messageId !== messageId)
  ) {
    if (streams[sessionId]) useStreamStore.getState().end(sessionId);
    useStreamStore.getState().begin(sessionId, messageId, state.turn.quick);
  }
  useStreamStore.getState().setSnapshot(sessionId, {
    parts,
    toolCalls: toolCallsOf(parts),
    status: "streaming",
  });
};

const createSessionChat = (
  sessionId: string,
  meta: SessionMeta,
): SessionChat => {
  const state: SessionChatState = {
    turn: { quick: false, startedAt: Date.now() },
    lastStatus: null,
    hydrated: false,
    hydrating: null,
    unsubscribes: [],
  };

  const agent = createSessionAgent(sessionId, meta);
  const transport = new DirectChatTransport({
    agent,
    options: state.turn,
    messageMetadata: ({ part }) => {
      const modelId =
        useSessionIndex.getState().getMeta(sessionId)?.modelId ?? meta.modelId;
      if (part.type === "start") {
        return { createdAt: state.turn.startedAt, modelId };
      }
      if (part.type === "finish") {
        return {
          createdAt: state.turn.startedAt,
          modelId,
          usage: {
            input: part.totalUsage.inputTokens ?? 0,
            output: part.totalUsage.outputTokens ?? 0,
          },
        };
      }
      return undefined;
    },
  }) as ChatTransport<ChatUIMessage>;

  const chat = new Chat<ChatUIMessage>({
    id: sessionId,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onError: (error) => {
      console.error("Chat stream failed", error);
      state.lastStatus = "error";
    },
    onFinish: ({ message, isAbort, isError }) => {
      const status: MessageStatus = isError
        ? "error"
        : isAbort
          ? "aborted"
          : "complete";
      state.lastStatus = status;
      // Keep the mark on the message so it survives the next turn.
      message.metadata = { ...message.metadata, status };
      void saveFinishedTurn(sessionId, message, status);
    },
  });

  useStreamStore.getState().bindAbort(sessionId, () => chat.stop());
  state.unsubscribes.push(
    chat["~registerMessagesCallback"](
      () => syncStream(sessionId, chat, state),
      32,
    ),
    chat["~registerStatusCallback"](() =>
      syncStream(sessionId, chat, state),
    ),
  );

  return { chat, state };
};

/** The chat for a session, created and bound on first use. */
const sessionFor = (
  sessionId: string,
  meta: SessionMeta,
): SessionChat => {
  const session = sessions.get(sessionId) ?? createSessionChat(sessionId, meta);
  sessions.set(sessionId, session);
  return session;
};

export const chatFor = (
  sessionId: string,
  meta: SessionMeta,
): Chat<ChatUIMessage> => sessionFor(sessionId, meta).chat;

const hydrate = (sessionId: string, session: SessionChat): Promise<void> => {
  if (session.state.hydrated) return Promise.resolve();
  if (session.state.hydrating) return session.state.hydrating;

  session.state.hydrating = (async () => {
    try {
      const messages = await readChatMessages(sessionId);
      if (session.chat.messages.length === 0 && messages.length > 0) {
        session.chat.messages = messages;
      }
      session.state.hydrated = true;
    } finally {
      if (!session.state.hydrated) session.state.hydrating = null;
    }
  })();

  return session.state.hydrating;
};

/** The chat with the session's history loaded, ready to send. */
export const ensureSessionChat = async (
  sessionId: string,
  meta: SessionMeta,
): Promise<SessionChat> => {
  const session = sessionFor(sessionId, meta);
  await hydrate(sessionId, session);
  return session;
};

/** Rewrite the live transcript from disk (after a revert). */
export const resyncSessionChat = async (sessionId: string): Promise<void> => {
  const session = sessions.get(sessionId);
  if (!session || isBusy(session.chat)) return;
  session.chat.messages = await readChatMessages(sessionId);
  session.state.hydrated = true;
};

export const lastStatusFor = (sessionId: string): MessageStatus | null =>
  sessions.get(sessionId)?.state.lastStatus ?? null;

export const disposeChat = (sessionId: string): void => {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.chat.stop();
  session.state.unsubscribes.forEach((unsubscribe) => unsubscribe());
  useStreamStore.getState().unbindAbort(sessionId);
  useStreamStore.getState().end(sessionId);
  sessions.delete(sessionId);
};

export const clearChats = (): void => {
  for (const sessionId of [...sessions.keys()]) disposeChat(sessionId);
};

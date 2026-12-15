import { Chat } from "@ai-sdk/react";
import {
  DirectChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type ChatTransport,
} from "ai";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import {
  bindAbort,
  unbindAbort,
  useChatRuntimeStore,
} from "@/lib/store/use-chat-runtime-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { MessageStatus, SessionMeta } from "@/lib/store/session/types";
import { toolCallsOf } from "@/lib/store/session/types";
import { createSessionAgent, type TurnOptions } from "./agent";
import {
  approvalRequestsOf,
  hasPendingApproval,
  uiToLegacy,
  type ChatUIMessage,
} from "./message-adapter";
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
 * Mirror the live turn into the chat runtime store the composer, rail, and
 * sidebar read. The SDK chat is the source of truth; this is display state.
 */
const syncStream = (
  sessionId: string,
  chat: Chat<ChatUIMessage>,
  state: SessionChatState,
): void => {
  const store = useChatRuntimeStore.getState();

  if (!isBusy(chat)) {
    store.end(sessionId);
    return;
  }

  const last = chat.messages[chat.messages.length - 1];
  const lastAssistant = last?.role === "assistant" ? last : null;
  const legacy = lastAssistant
    ? uiToLegacy(lastAssistant, { status: "streaming" })
    : null;
  const messageId = lastAssistant?.id ?? "";
  const current = store.runs[sessionId];

  if (!current || (messageId && current.messageId !== messageId)) {
    if (current) store.end(sessionId);
    store.begin(sessionId, messageId, state.turn.quick);
  }
  store.update(sessionId, {
    toolCalls: toolCallsOf(legacy?.parts ?? []),
  });
};

/**
 * Mirror pending native approvals so the rail and attention hooks can see
 * sessions that are not mounted. The messages own the truth.
 */
const syncApprovals = (
  sessionId: string,
  chat: Chat<ChatUIMessage>,
): void => {
  const requests = chat.messages.flatMap(approvalRequestsOf);
  useApprovalStore
    .getState()
    .sync(sessionId, requests.map((request) => ({ ...request, sessionId })));

  // Heal the persisted attention flag from the messages themselves.
  const pending = requests.length > 0;
  const meta = useSessionIndex.getState().getMeta(sessionId);
  if (meta && Boolean(meta.pendingApproval) !== pending) {
    useSessionIndex.getState().updateMeta(sessionId, { pendingApproval: pending });
  }
};

const syncSession = (
  sessionId: string,
  chat: Chat<ChatUIMessage>,
  state: SessionChatState,
): void => {
  syncApprovals(sessionId, chat);
  syncStream(sessionId, chat, state);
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

  bindAbort(sessionId, () => chat.stop());
  state.unsubscribes.push(
    chat["~registerMessagesCallback"](
      () => syncSession(sessionId, chat, state),
      32,
    ),
    chat["~registerStatusCallback"](() =>
      syncSession(sessionId, chat, state),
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
      syncApprovals(sessionId, session.chat);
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
  syncApprovals(sessionId, session.chat);
  session.state.hydrated = true;
};

/** Answer a native approval request; the SDK continues the tool loop. */
export const respondToApproval = (
  sessionId: string,
  approvalId: string,
  approved: boolean,
): void => {
  const session = sessions.get(sessionId);
  if (!session) return;

  useSessionIndex.getState().updateMeta(sessionId, { pendingApproval: false });
  void Promise.resolve(
    session.chat.addToolApprovalResponse({ id: approvalId, approved }),
  ).catch((error: unknown) =>
    console.error("Approval response failed", error),
  );
};

export const lastStatusFor = (sessionId: string): MessageStatus | null =>
  sessions.get(sessionId)?.state.lastStatus ?? null;

/** A loaded chat is paused on a native approval. */
export const isAwaitingApproval = (sessionId: string): boolean => {
  const session = sessions.get(sessionId);
  return session ? session.chat.messages.some(hasPendingApproval) : false;
};

export const disposeChat = (sessionId: string): void => {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.chat.stop();
  session.state.unsubscribes.forEach((unsubscribe) => unsubscribe());
  unbindAbort(sessionId);
  useChatRuntimeStore.getState().end(sessionId);
  useApprovalStore.getState().clear(sessionId);
  sessions.delete(sessionId);
};

export const clearChats = (): void => {
  for (const sessionId of [...sessions.keys()]) disposeChat(sessionId);
};

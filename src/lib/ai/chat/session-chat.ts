import { Chat } from "@ai-sdk/react";
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  smoothStream,
} from "ai";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import {
  bindAbort,
  unbindAbort,
  useChatRuntimeStore,
} from "@/lib/store/use-chat-runtime-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { ModelId } from "@/lib/ai/models";
import type { MessageStatus, SessionMeta } from "@/lib/store/session/types";
import { toolCallsOf } from "@/lib/store/session/types";
import { createSessionAgent } from "./agent";
import {
  approvalRequestsOf,
  hasPendingApproval,
  uiToLegacy,
  type ChatUIMessage,
} from "./message-adapter";
import { readChatMessages, saveFinishedTurn } from "./persistence";
import { SessionChatTransport, type TurnBody } from "./transport";

export interface SessionChatState {
  /** The result of the last finished turn, for the transcript's marker. */
  lastStatus: MessageStatus | null;
  hydrated: boolean;
  hydrating: Promise<void> | null;
}

/** One chat instance plus the mutable state its callbacks close over. */
export interface SessionChat {
  chat: Chat<ChatUIMessage>;
  /** The session this chat was built for; its live model is read from it. */
  meta: SessionMeta;
  state: SessionChatState;
}

const lastOfRole = (
  chat: Chat<ChatUIMessage>,
  role: ChatUIMessage["role"],
): ChatUIMessage | undefined =>
  [...chat.messages].reverse().find((message) => message.role === role);

/** The message model the next send will use. */
export const modelIdFor = (sessionId: string, meta: SessionMeta): ModelId =>
  useSessionIndex.getState().getMeta(sessionId)?.modelId ?? meta.modelId;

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
    const quick = lastOfRole(chat, "user")?.metadata?.quick ?? false;
    store.begin(sessionId, messageId, quick);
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

const syncSession = (sessionId: string, chat: Chat<ChatUIMessage>): void => {
  syncApprovals(sessionId, chat);
  syncStream(sessionId, chat);
};

const createSessionChat = (
  sessionId: string,
  meta: SessionMeta,
): SessionChat => {
  const state: SessionChatState = {
    lastStatus: null,
    hydrated: false,
    hydrating: null,
  };

  const transport = new SessionChatTransport({
    agent: createSessionAgent(sessionId, meta),
    // The old word-by-word pacing; the transport is the only owner of it.
    transform: smoothStream({ delayInMs: 5, chunking: "word" }),
  });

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
  // Display mirrors; they die with the chat, which dispose removes from here.
  void chat["~registerMessagesCallback"](
    () => syncSession(sessionId, chat),
    32,
  );
  void chat["~registerStatusCallback"](() => syncSession(sessionId, chat));

  return { chat, meta, state };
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

/**
 * The body a resumed turn carries. The chat re-passes the previous body on an
 * automatic continuation, but a user-approved approval starts from the
 * transcript: the paused message's creation time and the mode of the turn that
 * asked. A reload has no mode to recover, so it continues unquick.
 */
const continuationBody = (
  sessionId: string,
  session: SessionChat,
): TurnBody => ({
  turn: {
    quick: lastOfRole(session.chat, "user")?.metadata?.quick ?? false,
    startedAt:
      lastOfRole(session.chat, "assistant")?.metadata?.createdAt ?? Date.now(),
  },
  modelId: modelIdFor(sessionId, session.meta),
});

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
    session.chat.addToolApprovalResponse({
      id: approvalId,
      approved,
      options: { body: continuationBody(sessionId, session) },
    }),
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

export const disposeChat = async (sessionId: string): Promise<void> => {
  const session = sessions.get(sessionId);
  if (!session) return;
  unbindAbort(sessionId);
  useChatRuntimeStore.getState().end(sessionId);
  useApprovalStore.getState().clear(sessionId);
  sessions.delete(sessionId);
  // Teardown is best effort: a failed stop must not break the caller.
  await session.chat.dispose().catch((error: unknown) => {
    console.error("Chat dispose failed", error);
  });
};

export const clearChats = (): void => {
  for (const sessionId of [...sessions.keys()]) void disposeChat(sessionId);
};

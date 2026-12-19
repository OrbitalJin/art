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
import type { MemoryTurn } from "@/lib/memory/prompt";
import type { MessageStatus, SessionMeta } from "@/lib/store/session/types";
import { createSessionAgent } from "./agent";
import {
  approvalRequestsOf,
  blocksOf,
  hasPendingApproval,
  withRecallReceipt,
  type ChatUIMessage,
} from "./message-adapter";
import { readChatMessages, saveFinishedTurn } from "./persistence";
import { SessionChatTransport, turnBody, type TurnOptions } from "./transport";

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

/**
 * The mode of the turn in flight: the user message that started it carries it.
 * Every other reader of the mode (the runtime mirror, a resumed approval) goes
 * through here, so there is one derivation.
 */
const quickOf = (messages: ChatUIMessage[]): boolean =>
  [...messages].reverse().find((message) => message.role === "user")?.metadata
    ?.quick ?? false;

/**
 * The memory snapshot of the turn in flight. Like `quick`, it is read from the
 * user message that started the turn so a resumed approval keeps the exact
 * prompt and refs the turn was sent with.
 */
const memoryOf = (messages: ChatUIMessage[]): MemoryTurn | undefined =>
  [...messages].reverse().find((message) => message.role === "user")?.metadata
    ?.memory;

/** The message model the next send will use: the session's live model. */
export const liveModelId = (sessionId: string, fallback: ModelId): ModelId =>
  useSessionIndex.getState().getMeta(sessionId)?.modelId ?? fallback;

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
  const messageId = lastAssistant?.id ?? "";
  const current = store.runs[sessionId];

  if (!current || (messageId && current.messageId !== messageId)) {
    if (current) store.end(sessionId);
    store.begin(sessionId, messageId, quickOf(chat.messages));
  }
  store.update(sessionId, {
    toolCalls: lastAssistant ? blocksOf(lastAssistant) : [],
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
      // Keep the mark on the message so it survives the next turn, and fold
      // any memory lookup results into the recall receipt.
      const completed = withRecallReceipt({
        ...message,
        metadata: { ...message.metadata, status },
      });
      message.metadata = completed.metadata;
      // Replace the message immutably so the live transcript re-renders with
      // the receipt, not just the version saved to disk.
      chat.messages = chat.messages.map((entry) =>
        entry.id === completed.id ? completed : entry,
      );
      void saveFinishedTurn(sessionId, completed, status);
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
 * The options a resumed turn carries. The SDK re-passes the previous request
 * body on an automatic continuation, but answering a pending approval starts
 * from the transcript, so the paused turn is read back from its own messages:
 * the creation time from the message waiting on the approval, the mode and
 * memory snapshot from the user message that started it. A quick turn cannot
 * request an approval at all — it drops every mutating tool and carries no
 * approval policy — so a paused approval is always a confirm-mode turn and
 * resumes with the mode it paused with, reloaded or not.
 */
export const resumedTurn = (messages: ChatUIMessage[]): TurnOptions => {
  const paused = [...messages]
    .reverse()
    .find(
      (message) => message.role === "assistant" && hasPendingApproval(message),
    );
  const memory = memoryOf(messages);

  return {
    quick: quickOf(messages),
    startedAt: paused?.metadata?.createdAt ?? Date.now(),
    ...(memory ? { memory } : {}),
  };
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
  const body = turnBody(
    resumedTurn(session.chat.messages),
    liveModelId(sessionId, session.meta.modelId),
  );
  void Promise.resolve(
    session.chat.addToolApprovalResponse({
      id: approvalId,
      approved,
      options: { body },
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

export const clearChats = async (): Promise<void> => {
  await Promise.all(
    [...sessions.keys()].map((sessionId) => disposeChat(sessionId)),
  );
};

import { Chat } from "@ai-sdk/react";
import { smoothStream } from "ai";
import { isModelIdAllowed } from "@/lib/ai/models";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { MessageStatus, SessionMeta } from "@/lib/store/session/types";
import { createSessionAgent } from "./agent";
import type { ChatUIMessage } from "./message-adapter";
import { userParts } from "./send";
import { isBusy, liveModelId } from "./session-chat";
import { SessionChatTransport, turnBody } from "./transport";

export const SIDE_CHAT_MAX_STEPS = 3;

export interface BtwCommand {
  /** The main draft left after the command line is removed. */
  rest: string;
  /** The question typed after `/btw`, or an empty string. */
  question: string;
}

/**
 * Match a trailing `/btw` command line: bare `/btw`, `/btw question`, or a
 * command line after an earlier draft. Case-insensitive; never matches a
 * prefix like `/btwfoo` or a mention in the middle of a line.
 */
const BTW_COMMAND =
  /(?:^|\r?\n)[ \t]*\/btw(?=$|[ \t])(?:[ \t]+([^\r\n]*))?[ \t\r\n]*$/i;

export const parseBtwCommand = (text: string): BtwCommand | null => {
  const match = BTW_COMMAND.exec(text);
  if (!match) return null;
  return {
    rest: text.slice(0, match.index),
    question: (match[1] ?? "").trim(),
  };
};

export interface SideChatSeedOptions {
  busy?: boolean;
  pendingApproval?: boolean;
}

/**
 * Clone the main transcript for the side chat. While the main turn is in
 * flight or waiting on an approval, its trailing assistant message is
 * incomplete and is left out; the latest user message stays.
 */
export const seedSideChatMessages = (
  messages: readonly ChatUIMessage[],
  { busy = false, pendingApproval = false }: SideChatSeedOptions = {},
): ChatUIMessage[] => {
  const cloned = structuredClone(messages) as ChatUIMessage[];
  if (!busy && !pendingApproval) return cloned;
  return cloned.at(-1)?.role === "assistant" ? cloned.slice(0, -1) : cloned;
};

/** Build the transient, read-only chat for a side chat. Never persisted. */
export const createSideChat = ({
  sessionId,
  meta,
  seed,
}: {
  sessionId: string;
  meta: SessionMeta;
  seed: ChatUIMessage[];
}): Chat<ChatUIMessage> => {
  const chat = new Chat<ChatUIMessage>({
    id: `sidechat:${sessionId}:${crypto.randomUUID()}`,
    messages: seed,
    transport: new SessionChatTransport({
      agent: createSessionAgent(sessionId, meta, {
        accessMode: "readonly",
        maxSteps: SIDE_CHAT_MAX_STEPS,
      }),
      transform: smoothStream({ delayInMs: 5, chunking: "word" }),
    }),
    onError: (error) => {
      console.error("Side chat stream failed", error);
    },
    onFinish: ({ message, isAbort, isError }) => {
      const status: MessageStatus = isError
        ? "error"
        : isAbort
          ? "aborted"
          : "complete";
      const completed = {
        ...message,
        metadata: { ...message.metadata, status },
      };
      // Keep the mark on the message so the footer can show Stopped.
      message.metadata = completed.metadata;
      chat.messages = chat.messages.map((entry) =>
        entry.id === completed.id ? completed : entry,
      );
    },
  });
  return chat;
};

/** The inline error that blocks a side-chat send, if any. */
export const sideChatGuardError = (
  chat: Chat<ChatUIMessage>,
  sessionId: string,
): string | null => {
  if (isBusy(chat)) return "Side chat is still replying.";
  const meta = useSessionIndex.getState().getMeta(sessionId);
  if (!meta) return "This session is no longer available.";
  if (!useSettingsStore.getState().keys?.gateway) {
    return "Add a gateway key in Settings to start a side chat.";
  }
  const modelId = liveModelId(sessionId, meta.modelId);
  if (!isModelIdAllowed(modelId)) {
    return "That model is unavailable. Pick another model to continue.";
  }
  return null;
};

/**
 * Send one aside turn through the normal transport. Returns an inline error
 * message instead of throwing, and touches no session store or transcript.
 */
export const sendSideChatTurn = async (
  chat: Chat<ChatUIMessage>,
  sessionId: string,
  text: string,
): Promise<string | null> => {
  const bodyText = text.trim();
  if (!bodyText) return null;

  const guard = sideChatGuardError(chat, sessionId);
  if (guard) return guard;

  const meta = useSessionIndex.getState().getMeta(sessionId);
  if (!meta) return "This session is no longer available.";
  const modelId = liveModelId(sessionId, meta.modelId);
  const startedAt = Date.now();

  if (chat.status === "error") chat.clearError();

  try {
    await chat.sendMessage(
      {
        id: crypto.randomUUID(),
        role: "user",
        parts: userParts(bodyText),
        metadata: { displayText: bodyText, createdAt: startedAt },
      },
      { body: turnBody({ startedAt }, modelId) },
    );
    return null;
  } catch (error) {
    console.error("Side chat send failed", error);
    return error instanceof Error ? error.message : "Side chat failed to send.";
  }
};

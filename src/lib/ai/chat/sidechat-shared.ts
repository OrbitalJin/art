import { Chat } from "@ai-sdk/react";
import { smoothStream } from "ai";
import { isModelIdAllowed, type ModelId } from "@/lib/ai/models";
import type { MessageStatus } from "@/lib/store/session/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { ChatUIMessage } from "./message-adapter";
import { SessionChatTransport, turnBody, type SessionAgent } from "./transport";
import { userParts } from "./user-parts";

export const isSideChatBusy = (chat: Chat<ChatUIMessage>): boolean =>
  chat.status === "submitted" || chat.status === "streaming";

/** The shared send gate: busy chat, target availability, key, then model. */
export const sideChatCommonGuardError = (
  chat: Chat<ChatUIMessage>,
  {
    modelId,
    unavailable,
  }: {
    modelId: ModelId | undefined;
    unavailable: string | null;
  },
): string | null => {
  if (isSideChatBusy(chat)) return "Side chat is still replying.";
  if (unavailable) return unavailable;
  if (!useSettingsStore.getState().keys?.gateway) {
    return "Add a gateway key in Settings to start a side chat.";
  }
  if (!isModelIdAllowed(modelId)) {
    return "That model is unavailable. Pick another model to continue.";
  }
  return null;
};

export interface SideChatSendInput {
  /** What the transcript shows; defaults to the same text the model sees. */
  displayText: string;
  /** Model-facing text when it differs from the visible message. */
  modelText?: string;
  modelId: ModelId;
}

/**
 * Send one aside turn through the chat's transport. Returns an inline error
 * instead of throwing and never touches persisted session state.
 */
export const sendSideChatMessage = async (
  chat: Chat<ChatUIMessage>,
  { displayText, modelText, modelId }: SideChatSendInput,
): Promise<string | null> => {
  const startedAt = Date.now();
  if (chat.status === "error") chat.clearError();

  try {
    await chat.sendMessage(
      {
        id: crypto.randomUUID(),
        role: "user",
        parts: userParts(modelText ?? displayText),
        metadata: { displayText, createdAt: startedAt },
      },
      { body: turnBody({ startedAt }, modelId) },
    );
    return null;
  } catch (error) {
    console.error("Side chat send failed", error);
    return error instanceof Error ? error.message : "Side chat failed to send.";
  }
};

/** Build a transient, read-only aside chat over an agent. Never persisted. */
export const createTransientSideChat = ({
  id,
  agent,
  messages,
}: {
  id: string;
  agent: SessionAgent;
  messages?: ChatUIMessage[];
}): Chat<ChatUIMessage> => {
  const chat = new Chat<ChatUIMessage>({
    id,
    ...(messages ? { messages } : {}),
    transport: new SessionChatTransport({
      agent,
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

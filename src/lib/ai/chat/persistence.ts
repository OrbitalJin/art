import { toast } from "sonner";
import { format } from "@/lib/ai/prompts/format";
import { journalEntries, loadRefBodies } from "@/lib/ai/prompts/journal-refs";
import { generateSessionTitle } from "@/lib/ai/generate-session-title";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { useQuestionStore } from "@/lib/store/use-question-store";
import { readStoredMessages } from "@/lib/store/session/adapter";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { appendMessage } from "@/lib/store/session/commands";
import type { MessageStatus } from "@/lib/store/session/types";
import {
  hasPendingApproval,
  textOf,
  type ChatUIMessage,
} from "./message-adapter";

/**
 * The model-facing copy of a user message. Journal bodies are appended here so
 * the transcript can keep showing only what the user typed.
 */
export const modelTextOf = (
  message: ChatUIMessage,
  bodies: Map<string, string>,
): string | undefined => {
  const refs = message.metadata?.refs;
  if (message.role !== "user" || !refs?.length) return undefined;
  return textOf(message) + format.journalRefs(journalEntries(refs, bodies));
};

/** Append journal context to a hydrated user message, keeping the display copy. */
const withJournalText = (
  message: ChatUIMessage,
  bodies: Map<string, string>,
): ChatUIMessage => {
  const refs = message.metadata?.refs;
  if (message.role !== "user" || !refs?.length) return message;

  const index = message.parts.findIndex((part) => part.type === "text");
  const display =
    message.metadata?.displayText ??
    (index >= 0 ? (message.parts[index] as { text: string }).text : "");
  const text = display + format.journalRefs(journalEntries(refs, bodies));
  const parts = [...message.parts];
  const textPart = { type: "text" as const, text, state: "done" as const };
  if (index >= 0) parts[index] = textPart;
  else parts.unshift(textPart);

  return {
    ...message,
    parts,
    metadata: { ...message.metadata, displayText: display },
  };
};

/** Read a session's persisted transcript in the SDK's message shape. */
export const readChatMessages = async (
  sessionId: string,
): Promise<ChatUIMessage[]> => {
  await sessionDataStore.getState().ensure(sessionId);
  const stored = await readStoredMessages(sessionId);
  const refs = stored.flatMap((message) => message.metadata?.refs ?? []);
  const bodies = await loadRefBodies(refs);
  return stored.map((message) => withJournalText(message, bodies));
};

/** Write the assistant turn the chat just finished, then settle the side channels. */
export const saveFinishedTurn = async (
  sessionId: string,
  message: ChatUIMessage,
  status: MessageStatus,
): Promise<void> => {
  const session = useSessionIndex.getState().getMeta(sessionId);
  const saved: ChatUIMessage = {
    ...message,
    metadata: {
      ...message.metadata,
      status,
      modelId: message.metadata?.modelId ?? session?.modelId,
    },
  };
  const store = sessionDataStore.getState();
  await store.ensure(sessionId);
  const exists = store.cache[sessionId]?.messages.some(
    (entry) => entry.id === saved.id,
  );

  if (exists) store.updateMessage(sessionId, saved.id, saved);
  else await appendMessage(sessionId, saved);

  if (session) {
    useSessionIndex
      .getState()
      .updateMeta(sessionId, { pendingApproval: hasPendingApproval(message) });
  }

  // A paused approval is not the end of the turn: keep the plan and question
  // state the agent is still working with.
  if (!hasPendingApproval(message)) {
    useQuestionStore.getState().clear(sessionId);
    usePlanStore.getState().clear(sessionId);
  }

  if (!session) return;

  const label = session.title ? ` in “${session.title}”` : "";
  if (status === "error") toast.error(`Something went wrong${label}`);
  else if (status === "aborted") toast.info(`Stream aborted${label}`);

  if (status === "complete") {
    const messages = sessionDataStore.getState().cache[sessionId]?.messages;
    if (!session.titleGenerated && messages?.length === 2) {
      void generateSessionTitle(sessionId);
    }
  }
};

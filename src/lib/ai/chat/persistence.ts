import { toast } from "sonner";
import { format } from "@/lib/ai/prompts/format";
import { journalEntries, loadRefBodies } from "@/lib/ai/prompts/journal-refs";
import { generateSessionTitle } from "@/lib/ai/generate-session-title";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { useQuestionStore } from "@/lib/store/use-question-store";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { appendMessage } from "@/lib/store/session/commands";
import type { Message, MessageStatus } from "@/lib/store/session/types";
import { messageText } from "@/lib/store/session/types";
import {
  legacyToUI,
  uiToLegacy,
  type ChatUIMessage,
} from "./message-adapter";

/**
 * The model-facing copy of a user message. Journal bodies are appended here so
 * the transcript can keep showing only what the user typed.
 */
export const modelTextOf = (
  message: Message,
  bodies: Map<string, string>,
): string | undefined => {
  if (message.role !== "user" || !message.refs?.length) return undefined;
  return (
    messageText(message) + format.journalRefs(journalEntries(message.refs, bodies))
  );
};

/** Read a session's persisted transcript in the SDK's message shape. */
export const readChatMessages = async (
  sessionId: string,
): Promise<ChatUIMessage[]> => {
  await sessionDataStore.getState().ensure(sessionId);
  const stored = sessionDataStore.getState().cache[sessionId]?.messages ?? [];
  const bodies = await loadRefBodies(stored.flatMap((m) => m.refs ?? []));
  return stored.map((message) =>
    legacyToUI(message, { text: modelTextOf(message, bodies) }),
  );
};

/** Write the assistant turn the chat just finished, then settle the side channels. */
export const saveFinishedTurn = async (
  sessionId: string,
  message: ChatUIMessage,
  status: MessageStatus,
): Promise<void> => {
  const session = useSessionIndex.getState().getMeta(sessionId);
  const legacy = uiToLegacy(message, {
    status,
    modelId: session?.modelId,
  });
  const store = sessionDataStore.getState();
  await store.ensure(sessionId);
  const exists = store.cache[sessionId]?.messages.some(
    (entry) => entry.id === legacy.id,
  );

  if (exists) store.updateMessage(sessionId, legacy.id, legacy);
  else await appendMessage(sessionId, legacy);

  useApprovalStore.getState().clear(sessionId);
  useQuestionStore.getState().clear(sessionId);
  usePlanStore.getState().clear(sessionId);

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

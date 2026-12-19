import { toast } from "sonner";
import { loadRefBodies } from "@/lib/ai/prompts/journal-refs";
import type { JournalRef } from "@/lib/journal/ref";
import { resolveAttachmentUrl } from "@/lib/upload/url";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { appendMessage } from "@/lib/store/session/commands";
import { isModelIdAllowed } from "@/lib/ai/models";
import { buildMemoryTurn, recalledMemoryIds } from "@/lib/memory/prompt";
import { sessionMemoryEnabled } from "@/lib/memory/mode";
import { useMemoryStore } from "@/lib/memory/store";
import { ensureMemoryReady } from "@/lib/ai/tools/memory";
import type { ChatAttachment, SessionMeta } from "@/lib/store/session/types";
import {
  hasPendingApproval,
  textOf,
  type ChatUIMessage,
} from "./message-adapter";
import { modelTextOf } from "./persistence";
import { ensureSessionChat, isBusy, liveModelId } from "./session-chat";
import { turnBody } from "./transport";

export interface SendTurnInput {
  /** Display text, without journal context. */
  text: string;
  /** The turn runs without agent tools (a chat-style answer). */
  quick: boolean;
  /**
   * The user explicitly asked for a quick one-off (`?`). Distinct from a chat
   * turn that is quick only because no tools are in scope.
   */
  explicitQuick?: boolean;
  attachments?: ChatAttachment[];
  refs?: JournalRef[];
  /** The user message id when it was already persisted (edit/regenerate). */
  id?: string;
}

export const userParts = (
  text: string,
  attachments?: ChatAttachment[],
): ChatUIMessage["parts"] => [
  { type: "text", text, state: "done" },
  ...(attachments ?? []).map((attachment) => ({
    type: "file" as const,
    mediaType: attachment.mimeType,
    url: resolveAttachmentUrl(attachment.url),
    ...(attachment.mimeType.startsWith("image/")
      ? {}
      : { filename: attachment.name }),
  })),
];

/**
 * Persist the user turn, then hand it to the session's chat. The model-facing
 * text carries journal context; the stored message keeps only the typed text.
 */
export const sendToChat = async (
  sessionId: string,
  meta: SessionMeta,
  input: SendTurnInput,
): Promise<void> => {
  const session = await ensureSessionChat(sessionId, meta);
  const { chat, state } = session;

  if (isBusy(chat)) {
    toast.info("This session is already generating");
    return;
  }

  if (chat.messages.some(hasPendingApproval)) {
    toast.info("Resolve the pending approval first");
    return;
  }

  if (!useSettingsStore.getState().keys?.gateway) {
    toast.error("Add a gateway key in Settings to send messages.");
    return;
  }

  const modelId = liveModelId(sessionId, meta.modelId);
  if (!isModelIdAllowed(modelId)) {
    toast.error("That model is unavailable. Pick another model to continue.");
    return;
  }

  const id = input.id ?? crypto.randomUUID();

  // Compute the turn's memory snapshot before the user message is persisted:
  // this is the only retrieval for the turn, and both the user metadata and
  // the agent body must carry the same answer. Read the live session meta so a
  // just-renamed title or just-toggled memory switch is what this turn scores.
  const settings = useSettingsStore.getState();
  const liveMeta = useSessionIndex.getState().getMeta(sessionId) ?? meta;
  await ensureMemoryReady();
  // Hydration filled this cache; the current user text is scored separately
  // from these prior turns, so it is intentionally not in `recent`.
  const recent = (sessionDataStore.getState().cache[sessionId]?.messages ?? [])
    .map(textOf)
    .filter((text) => text.trim())
    .slice(-6);
  const memory = buildMemoryTurn({
    items: useMemoryStore.getState().items,
    mode: settings.memoryMode,
    sessionEnabled: sessionMemoryEnabled(liveMeta, settings.memoryNewSessions),
    accessMode: liveMeta.accessMode,
    // An auto-quick chat still writes memory; only an explicit `?` drops it.
    quick: input.explicitQuick ?? input.quick,
    text: input.text,
    title: liveMeta.title,
    recent,
  });

  if (!input.id) {
    await appendMessage(sessionId, {
      id,
      role: "user",
      parts: userParts(input.text, input.attachments),
      metadata: {
        createdAt: Date.now(),
        displayText: input.text,
        attachments: input.attachments,
        refs: input.refs,
        memory,
      },
    });
  }

  const stored = sessionDataStore
    .getState()
    .cache[sessionId]?.messages.find((message) => message.id === id);
  if (!stored) return;

  const bodies = await loadRefBodies(stored.metadata?.refs ?? []);
  const modelText = modelTextOf(stored, bodies) ?? input.text;

  const startedAt = Date.now();
  state.lastStatus = null;
  usePlanStore.getState().clear(sessionId);

  // One ledger entry per injected item (core and non-core) for the turn sent.
  const recalled = recalledMemoryIds(memory);
  if (recalled.length) {
    useMemoryStore.getState().markUsed(recalled, startedAt);
  }

  try {
    await chat.sendMessage(
      {
        id,
        role: "user",
        parts: userParts(modelText, input.attachments),
        metadata: {
          displayText: input.text,
          createdAt: startedAt,
          quick: input.quick,
          attachments: input.attachments,
          refs: input.refs,
          memory,
        },
      },
      {
        body: turnBody({ quick: input.quick, startedAt, memory }, modelId),
      },
    );
  } catch (error) {
    console.error("Chat send failed", error);
  }
};

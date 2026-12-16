import { toast } from "sonner";
import {
  clearChats,
  disposeChat,
  resyncSessionChat,
} from "@/lib/ai/chat/session-chat";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import {
  isChatRunning,
  useChatRuntimeStore,
} from "@/lib/store/use-chat-runtime-store";
import { useDraftStore } from "@/lib/store/use-draft-store";
import { useQuestionStore } from "@/lib/store/use-question-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { flushPersistedWrites } from "@/lib/store/persisted-storage";
import { migrateStoredSessions, storedSessionIds } from "./adapter";
import { sessionDataStore } from "./data-store";
import { useSessionIndex } from "./index-store";
import { createMeta } from "./meta";
import { SESSION_FILE_VERSION } from "./stored";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { ScopeEvent, SessionMeta } from "./types";

/** A reopen takes the row out of the Settled view, so show where it went. */
const revealReopenedSession = (): void => {
  const ui = useUIStateStore.getState();
  if (ui.chatState.sessionFilter === "settled") {
    ui.setChatState({ sessionFilter: "all" });
  }
};

export const appendMessage = async (
  sessionId: string,
  message: ChatUIMessage,
): Promise<void> => {
  await sessionDataStore.getState().ensure(sessionId);
  sessionDataStore.getState().addMessage(sessionId, message);

  // A user message means the thread is working again. Hooked here, at the one
  // place every user message lands, so no send path can skip it.
  if (
    message.role === "user" &&
    useSessionIndex.getState().getMeta(sessionId)?.settledAt
  ) {
    useSessionIndex.getState().reopen(sessionId);
    revealReopenedSession();
  }

  useSessionIndex.getState().touch(sessionId, Date.now());
};

export const revertMessage = async (
  sessionId: string,
  messageId: string,
): Promise<boolean> => {
  await sessionDataStore.getState().ensure(sessionId);
  const ok = sessionDataStore.getState().revert(sessionId, messageId);
  if (ok) {
    useSessionIndex.getState().touch(sessionId, Date.now());
    await resyncSessionChat(sessionId);
  }
  return ok;
};

/**
 * Record a mid-conversation scope change in the transcript. A brand-new
 * session's initial scope is not a change, so nothing is written until the
 * thread has at least one message.
 */
export const recordScopeEvent = (
  sessionId: string,
  event: Omit<ScopeEvent, "id" | "at">,
): void => {
  const data = sessionDataStore.getState().cache[sessionId];
  if (!data || data.messages.length === 0) return;
  sessionDataStore.getState().addEvent(sessionId, {
    ...event,
    id: crypto.randomUUID(),
    at: Date.now(),
  });
};

export const createSession = (title?: string): string => {
  const meta = createMeta({ title });
  useSessionIndex.getState().addMeta(meta);
  return meta.id;
};

export const deleteSession = async (id: string): Promise<void> => {
  await disposeChat(id);
  useDraftStore.getState().clear(id);
  useSessionIndex.getState().removeMeta(id);
  sessionDataStore.getState().remove(id);
};

const hasPendingAttention = (sessionId: string): boolean =>
  Boolean(useSessionIndex.getState().getMeta(sessionId)?.pendingApproval) ||
  [
    ...Object.values(useApprovalStore.getState().pending),
    ...Object.values(useQuestionStore.getState().pending),
  ].some(
    (entry) => entry.status === "pending" && entry.sessionId === sessionId,
  );

/**
 * Settle a finished thread, or reopen it. Settling is reversible and quiet,
 * with the undo in the toast so the row check stays a one-click gesture. A
 * thread that is still running or waiting on you is not finished yet.
 */
export const toggleSessionSettled = (id: string): void => {
  const meta = useSessionIndex.getState().getMeta(id);
  if (!meta) return;

  if (meta.settledAt) {
    useSessionIndex.getState().reopen(id);
    revealReopenedSession();
    toast.success("Session reopened.", {
      action: {
        label: "Undo",
        onClick: () => useSessionIndex.getState().settle(id),
      },
    });
    return;
  }

  if (isChatRunning(id)) {
    toast.info("This session is still running.");
    return;
  }

  if (hasPendingAttention(id)) {
    toast.info("This session is waiting on you.");
    return;
  }

  const wasPinned = Boolean(meta.pinned);
  useSessionIndex.getState().settle(id);
  toast.success("Session settled.", {
    action: {
      label: "Undo",
      onClick: () => {
        useSessionIndex.getState().reopen(id);
        if (wasPinned) useSessionIndex.getState().togglePinned(id);
      },
    },
  });
};

export const purgeSessions = async (): Promise<void> => {
  await clearChats();
  useChatRuntimeStore.getState().clearAll();
  useDraftStore.getState().clearAll();

  for (const meta of useSessionIndex.getState().sessions) {
    sessionDataStore.getState().remove(meta.id);
  }

  const meta = createMeta({});
  useSessionIndex.setState({ sessions: [meta], activeId: meta.id });
};

export const branchFromSession = async (
  sessionId: string,
  messageId: string,
  keepMessage: boolean,
): Promise<boolean> => {
  const source = useSessionIndex.getState().getMeta(sessionId);
  if (!source) return false;

  await sessionDataStore.getState().ensure(sessionId);
  const data = sessionDataStore.getState().cache[sessionId];
  if (!data) return false;

  const index = data.messages.findIndex((m) => m.id === messageId);
  if (index < 0) return false;

  const meta: SessionMeta = {
    ...source,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    branchOf: sessionId,
    settledAt: undefined,
  };

  useSessionIndex.getState().addMeta(meta);
  sessionDataStore
    .getState()
    .setMessages(meta.id, data.messages.slice(0, index + (keepMessage ? 1 : 0)));
  return true;
};

export const branchSession = async (id: string): Promise<boolean> => {
  const source = useSessionIndex.getState().getMeta(id);
  if (!source) return false;

  await sessionDataStore.getState().ensure(id);
  const data = sessionDataStore.getState().cache[id] ?? { messages: [] };

  const meta: SessionMeta = {
    ...source,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    branchOf: id,
    settledAt: undefined,
  };

  useSessionIndex.getState().addMeta(meta);
  sessionDataStore.getState().setMessages(meta.id, data.messages);
  return true;
};

/**
 * Boots the session index and message cache.
 */
export const hydrateSessions = async (): Promise<void> => {
  await useSettingsStore.persist.rehydrate();
  await useSessionIndex.persist.rehydrate();

  // A migration that throws leaves the store unhydrated. Seeding a fresh
  // session here would write over the stored index, so stop instead and leave
  // the data on disk untouched for the next build to read.
  if (!useSessionIndex.persist.hasHydrated()) {
    console.error(
      "Session index failed to hydrate; leaving stored data untouched.",
    );
    useSessionIndex.getState().setMigration({
      status: "error",
      error: "Sessions could not be loaded. Your data was left untouched.",
    });
    return;
  }

  if (useSessionIndex.getState().sessions.length === 0) {
    const meta = createMeta({});
    useSessionIndex.getState().replaceAll([meta], meta.id);
  }

  const state = useSessionIndex.getState();
  const activeId =
    state.activeId && state.sessions.some((s) => s.id === state.activeId)
      ? state.activeId
      : (state.sessions[0]?.id ?? null);

  // One-shot session-file upgrade. The marker advances only when every file
  // succeeds, so an interrupted run resumes on the next boot.
  if ((state.dataVersion ?? 0) < SESSION_FILE_VERSION) {
    const ids = await storedSessionIds(state.sessions.map((s) => s.id));
    const setMigration = useSessionIndex.getState().setMigration;
    setMigration({
      status: "running",
      done: 0,
      total: ids.length,
      error: undefined,
    });

    const result = await migrateStoredSessions(ids, (done, total) => {
      setMigration({ status: "running", done, total });
    });

    if (result.failed === 0) {
      useSessionIndex.setState({ dataVersion: SESSION_FILE_VERSION });
      await flushPersistedWrites();
      setMigration({ status: "done", done: ids.length, total: ids.length });
    } else {
      setMigration({
        status: "error",
        done: ids.length,
        total: ids.length,
        error: `${result.failed} session(s) could not be updated. Art will retry on the next launch.`,
      });
    }
  }

  // Render only after the migration, so no read can race an old file.
  useSessionIndex.setState({ activeId, hydrated: true });
  if (activeId) await sessionDataStore.getState().ensure(activeId);
};

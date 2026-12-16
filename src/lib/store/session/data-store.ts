import { useEffect } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import {
  clearSessionData,
  readSessionData,
  writeSessionData,
} from "./adapter";
import { useSessionIndex } from "./index-store";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { ScopeEvent, SessionData } from "./types";

interface LegacyAttachment {
  base64?: unknown;
}

/**
 * Pre-attachment sessions stored image bytes inline as base64. Strip those
 * attachment records (the new renderer only understands remote URLs) so the
 * session file shrinks; the caller flags the session `legacyMedia` to warn the
 * user.
 */
const pruneLegacyMedia = (
  data: SessionData,
): { data: SessionData; pruned: boolean } => {
  let pruned = false;

  const messages = data.messages.map((message) => {
    const hasLegacy = message.metadata?.attachments?.some(
      (attachment) => (attachment as LegacyAttachment).base64 !== undefined,
    );
    if (!hasLegacy) return message;
    pruned = true;
    return {
      ...message,
      metadata: { ...message.metadata, attachments: undefined },
    };
  });

  return { data: pruned ? { ...data, messages } : data, pruned };
};

export interface SessionDataState {
  cache: Record<string, SessionData | undefined>;
  ensure: (id: string) => Promise<void>;
  addMessage: (id: string, message: ChatUIMessage) => void;
  addEvent: (id: string, event: ScopeEvent) => void;
  updateMessage: (
    id: string,
    messageId: string,
    patch: Partial<ChatUIMessage>,
  ) => void;
  revert: (id: string, messageId: string) => boolean;
  setMessages: (id: string, messages: ChatUIMessage[]) => void;
  remove: (id: string) => void;
}

export const sessionDataStore = createStore<SessionDataState>()((set, get) => ({
  cache: {},

  ensure: async (id) => {
    if (get().cache[id] !== undefined) return;
    const read = await readSessionData(id);
    const { data, pruned } = pruneLegacyMedia(read?.data ?? { messages: [] });
    set((state) => ({
      cache: { ...state.cache, [id]: data },
    }));
    // One lazy rewrite moves an old file to the UI-message shape.
    if (read?.migrated || pruned) {
      await writeSessionData(id, data);
    }
    if (pruned) {
      useSessionIndex.getState().updateMeta(id, { legacyMedia: true });
    }
  },

  addMessage: (id, message) => {
    const data = get().cache[id] ?? { messages: [] };
    const next = { ...data, messages: [...data.messages, message] };
    set((state) => ({ cache: { ...state.cache, [id]: next } }));
    void writeSessionData(id, next);
  },

  addEvent: (id, event) => {
    const data = get().cache[id] ?? { messages: [] };
    const next = { ...data, events: [...(data.events ?? []), event] };
    set((state) => ({ cache: { ...state.cache, [id]: next } }));
    void writeSessionData(id, next);
  },

  updateMessage: (id, messageId, patch) => {
    const data = get().cache[id];
    if (!data) return;
    const next = {
      ...data,
      messages: data.messages.map((message) =>
        message.id === messageId ? { ...message, ...patch } : message,
      ),
    };
    set((state) => ({ cache: { ...state.cache, [id]: next } }));
    void writeSessionData(id, next);
  },

  revert: (id, messageId) => {
    const data = get().cache[id];
    if (!data) return false;
    const index = data.messages.findIndex((m) => m.id === messageId);
    if (index < 0) return false;
    const messages = data.messages.slice(0, index);
    const cutoff = messages[messages.length - 1]?.metadata?.createdAt ?? 0;
    const next = {
      ...data,
      messages,
      events: data.events?.filter((event) => event.at <= cutoff),
    };
    set((state) => ({ cache: { ...state.cache, [id]: next } }));
    void writeSessionData(id, next);
    return true;
  },

  setMessages: (id, messages) => {
    const data = get().cache[id] ?? { messages: [] };
    const next = { ...data, messages };
    set((state) => ({ cache: { ...state.cache, [id]: next } }));
    void writeSessionData(id, next);
  },

  remove: (id) => {
    set((state) => {
      if (!(id in state.cache)) return state;
      const cache = { ...state.cache };
      delete cache[id];
      return { cache };
    });
    void clearSessionData(id);
  },
}));

export const useSession = (id: string | null): SessionData | undefined => {
  const data = useStore(sessionDataStore, (state) =>
    id ? state.cache[id] : undefined,
  );
  useEffect(() => {
    if (id) void sessionDataStore.getState().ensure(id);
  }, [id]);
  return data;
};

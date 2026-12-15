import { create } from "zustand";
import type { MessageStatus, ToolCallBlock } from "@/lib/store/session/types";

export interface ChatRun {
  status: MessageStatus;
  messageId: string;
  quick: boolean;
  toolCalls: ToolCallBlock[];
}

interface ChatRuntimeState {
  /** Live turns, keyed by session. In-memory only; the chats own the truth. */
  runs: Record<string, ChatRun>;
  begin: (sessionId: string, messageId: string, quick: boolean) => void;
  update: (
    sessionId: string,
    patch: Partial<Pick<ChatRun, "status" | "toolCalls">>,
  ) => void;
  end: (sessionId: string) => void;
  abort: (sessionId?: string) => void;
  clearAll: () => void;
}

const aborters = new Map<string, () => void>();

export const useChatRuntimeStore = create<ChatRuntimeState>()((set) => ({
  runs: {},

  begin: (sessionId, messageId, quick) =>
    set((state) => ({
      runs: {
        ...state.runs,
        [sessionId]: { status: "streaming", messageId, quick, toolCalls: [] },
      },
    })),

  update: (sessionId, patch) =>
    set((state) => {
      const current = state.runs[sessionId];
      if (!current) return state;
      return {
        runs: {
          ...state.runs,
          [sessionId]: { ...current, ...patch },
        },
      };
    }),

  end: (sessionId) =>
    set((state) => {
      if (!(sessionId in state.runs)) return state;
      const runs = { ...state.runs };
      delete runs[sessionId];
      return { runs };
    }),

  abort: (sessionId) => {
    if (sessionId) aborters.get(sessionId)?.();
  },

  clearAll: () => {
    for (const stop of aborters.values()) stop();
    aborters.clear();
    set({ runs: {} });
  },
}));

/** Let the chat that owns a session supply the stop action. */
export const bindAbort = (sessionId: string, stop: () => void): void => {
  aborters.set(sessionId, stop);
};

export const unbindAbort = (sessionId: string): void => {
  aborters.delete(sessionId);
};

export const isChatRunning = (sessionId: string): boolean =>
  Boolean(useChatRuntimeStore.getState().runs[sessionId]);

export const useIsStreaming = (sessionId?: string | null): boolean =>
  useChatRuntimeStore((state) =>
    sessionId ? Boolean(state.runs[sessionId]) : false,
  );

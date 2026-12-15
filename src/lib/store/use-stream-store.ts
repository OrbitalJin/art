import { create } from "zustand";
import type { MessageStatus } from "@/lib/store/session/types";
import {
  initialAccumulator,
  type StreamAccumulator,
} from "@/lib/ai/stream/stream-accumulator";

export interface SessionStream {
  snapshot: StreamAccumulator;
  status: MessageStatus;
  /**
   * The id the live stream is rendered under. It is generated up front and
   * reused for the persisted message so the list item keeps the same React key
   * across stream end — otherwise the item unmounts and remounts, briefly
   * shrinking the content and yanking a scrolled-up reader to the bottom.
   */
  messageId: string;
  /** A quick turn, so the composer hides plan and step chrome. */
  quick: boolean;
}

interface StreamState {
  streams: Record<string, SessionStream>;
  begin: (
    sessionId: string,
    messageId: string,
    quick: boolean,
  ) => AbortController;
  setSnapshot: (sessionId: string, snapshot: StreamAccumulator) => void;
  end: (sessionId: string) => void;
  /** Let a stream owner (the SDK chat) supply its own stop. */
  bindAbort: (sessionId: string, stop: () => void) => void;
  unbindAbort: (sessionId: string) => void;
  abort: (sessionId?: string) => void;
  clearAll: () => void;
}

const controllers = new Map<string, AbortController>();
const aborters = new Map<string, () => void>();

export const useStreamStore = create<StreamState>()((set) => ({
  streams: {},

  begin: (sessionId, messageId, quick) => {
    const controller = new AbortController();
    controllers.set(sessionId, controller);
    set((state) => ({
      streams: {
        ...state.streams,
        [sessionId]: {
          snapshot: initialAccumulator,
          status: "streaming",
          messageId,
          quick,
        },
      },
    }));
    return controller;
  },

  setSnapshot: (sessionId, snapshot) => {
    set((state) => {
      const existing = state.streams[sessionId];
      if (!existing) return state;
      return {
        streams: {
          ...state.streams,
          [sessionId]: { ...existing, snapshot, status: snapshot.status },
        },
      };
    });
  },

  end: (sessionId) => {
    controllers.delete(sessionId);
    set((state) => {
      if (!(sessionId in state.streams)) return state;
      const streams = { ...state.streams };
      delete streams[sessionId];
      return { streams };
    });
  },

  bindAbort: (sessionId, stop) => {
    aborters.set(sessionId, stop);
  },

  unbindAbort: (sessionId) => {
    aborters.delete(sessionId);
  },

  abort: (sessionId) => {
    if (sessionId) {
      controllers.get(sessionId)?.abort();
      aborters.get(sessionId)?.();
    }
  },

  clearAll: () => {
    for (const controller of controllers.values()) controller.abort();
    for (const stop of aborters.values()) stop();
    controllers.clear();
    aborters.clear();
    set({ streams: {} });
  },
}));

export const useIsStreaming = (sessionId?: string | null): boolean =>
  useStreamStore((state) => !!sessionId && !!state.streams[sessionId]);
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  dismissShard,
  expireShards,
  forgetShard,
  markUsed,
  promoteShard,
  saveShard,
  updateShard,
  type LifecycleContext,
  type SaveResult,
} from "./lifecycle";
import { createFileStorage } from "@/lib/store/persisted-storage";
import type { ShardDraft, Shard, ShardPatch } from "./types";

export interface MemorySelectors {
  active: () => Shard[];
  pending: () => Shard[];
  pinned: () => Shard[];
  byId: (id: string) => Shard | undefined;
  count: () => number;
}

export interface MemoryState {
  items: Shard[];
  hydrated: boolean;
  hydrationError: string | null;

  save: (draft: ShardDraft, ctx: LifecycleContext) => SaveResult;
  update: (id: string, patch: ShardPatch, now: number) => SaveResult;
  forget: (id: string) => void;
  /** Undo support: put a forgotten snapshot back. */
  restore: (items: Shard[]) => void;
  promote: (id: string, patch: ShardPatch | undefined, now: number) => void;
  dismiss: (id: string, now: number, reason?: string) => void;
  markUsed: (ids: string[], now: number) => void;
  /** Import/backup replacement, preserving ids used by old transcripts. */
  replaceAll: (items: Shard[]) => void;
  clear: () => void;
  expire: (now: number) => void;
  selectors: MemorySelectors;
}

type PersistedMemory = Pick<MemoryState, "items">;

export const useMemoryStore = create<MemoryState>()(
  persist(
    (set, get) => ({
      items: [],
      hydrated: false,
      hydrationError: null,

      save: (draft, ctx) => {
        const result = saveShard(get().items, draft, ctx);
        if (result.ok) set({ items: result.items });
        return result;
      },

      update: (id, patch, now) => {
        const result = updateShard(get().items, id, patch, now);
        if (result.ok) set({ items: result.items });
        return result;
      },

      forget: (id) => set((state) => ({ items: forgetShard(state.items, id) })),

      // Undo replaces any current item with the same id, then appends the rest:
      // a dedupe-update undo must restore the previous wording in place rather
      // than leave the updated copy behind.
      restore: (snapshots) =>
        set((state) => {
          const restored = new Map(snapshots.map((item) => [item.id, item]));
          const items = state.items.map((item) => restored.get(item.id) ?? item);
          const present = new Set(items.map((item) => item.id));
          return {
            items: [
              ...items,
              ...snapshots.filter((item) => !present.has(item.id)),
            ],
          };
        }),

      promote: (id, patch, now) =>
        set((state) => ({ items: promoteShard(state.items, id, patch, now) })),

      dismiss: (id, now, reason) =>
        set((state) => ({ items: dismissShard(state.items, id, now, reason) })),

      markUsed: (ids, now) =>
        set((state) => ({ items: markUsed(state.items, ids, now) })),

      replaceAll: (items) => set({ items }),

      clear: () => set({ items: [] }),

      expire: (now) =>
        set((state) => {
          const items = expireShards(state.items, now);
          return items === state.items ? state : { items };
        }),

      selectors: {
        active: () => get().items.filter((item) => item.status === "active"),
        pending: () => get().items.filter((item) => item.status === "pending"),
        pinned: () => get().items.filter((item) => item.pinned),
        byId: (id) => get().items.find((item) => item.id === id),
        count: () => get().items.length,
      },
    }),
    {
      name: "memory-storage",
      version: 1,
      storage: createFileStorage<PersistedMemory>("memory.json"),
      partialize: (state) => ({ items: state.items }),
      migrate: (persisted) => persisted as PersistedMemory,
      onRehydrateStorage: () => (_state, error) => {
        useMemoryStore.setState({
          hydrated: true,
          hydrationError: error ? String(error) : null,
        });
      },
    },
  ),
);

export const shards = (): Shard[] => useMemoryStore.getState().items;

/**
 * Read `memory.json` once if it has not hydrated yet, then archive any events
 * past their grace window. Called at app boot and before memory tools run, so
 * expiry happens even in a session that never opens the Memory page.
 */
export const ensureMemoryReady = async (): Promise<string | null> => {
  const state = useMemoryStore.getState();
  if (!state.hydrated && !useMemoryStore.persist.hasHydrated()) {
    try {
      await useMemoryStore.persist.rehydrate();
    } catch (error) {
      console.error("Memory hydration failed", error);
      return "Memory is unavailable right now.";
    }
  }

  useMemoryStore.getState().expire(Date.now());
  return useMemoryStore.getState().hydrationError;
};

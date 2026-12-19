import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  dismissMemory,
  expireMemories,
  forgetMemory,
  markUsed,
  promoteMemory,
  saveMemory,
  updateMemory,
  type LifecycleContext,
  type SaveResult,
} from "./lifecycle";
import { createFileStorage } from "@/lib/store/persisted-storage";
import type { MemoryDraft, MemoryItem, MemoryPatch } from "./types";

export interface MemorySelectors {
  active: () => MemoryItem[];
  pending: () => MemoryItem[];
  pinned: () => MemoryItem[];
  byId: (id: string) => MemoryItem | undefined;
  count: () => number;
}

export interface MemoryState {
  items: MemoryItem[];
  hydrated: boolean;
  hydrationError: string | null;

  save: (draft: MemoryDraft, ctx: LifecycleContext) => SaveResult;
  update: (id: string, patch: MemoryPatch, now: number) => SaveResult;
  forget: (id: string) => void;
  /** Undo support: put a forgotten snapshot back. */
  restore: (items: MemoryItem[]) => void;
  promote: (id: string, patch: MemoryPatch | undefined, now: number) => void;
  dismiss: (id: string, now: number) => void;
  markUsed: (ids: string[], now: number) => void;
  /** Import/backup replacement, preserving ids used by `memoryRefs`. */
  replaceAll: (items: MemoryItem[]) => void;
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
        const result = saveMemory(get().items, draft, ctx);
        if (result.ok) set({ items: result.items });
        return result;
      },

      update: (id, patch, now) => {
        const result = updateMemory(get().items, id, patch, now);
        if (result.ok) set({ items: result.items });
        return result;
      },

      forget: (id) => set((state) => ({ items: forgetMemory(state.items, id) })),

      restore: (items) =>
        set((state) => {
          const present = new Set(state.items.map((item) => item.id));
          return {
            items: [...state.items, ...items.filter((item) => !present.has(item.id))],
          };
        }),

      promote: (id, patch, now) =>
        set((state) => ({ items: promoteMemory(state.items, id, patch, now) })),

      dismiss: (id, now) =>
        set((state) => ({ items: dismissMemory(state.items, id, now) })),

      markUsed: (ids, now) =>
        set((state) => ({ items: markUsed(state.items, ids, now) })),

      replaceAll: (items) => set({ items }),

      clear: () => set({ items: [] }),

      expire: (now) => set((state) => ({ items: expireMemories(state.items, now) })),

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

export const memoryItems = (): MemoryItem[] => useMemoryStore.getState().items;

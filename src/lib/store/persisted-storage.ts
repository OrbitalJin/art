import { load, type Store } from "@tauri-apps/plugin-store";
import type { PersistStorage, StorageValue } from "zustand/middleware";

/**
 * Wraps a Tauri store as a zustand `PersistStorage`.
 *
 * zustand persists on every `set`, including sets that fire before its async
 * hydration has read the stored value. Writing then would clobber the file
 * with the store's initial defaults, so `setItem` is dropped until the first
 * `getItem` resolves. `removeItem` (an explicit clear) is always honored.
 *
 * Writes are also coalesced. Every value is a full snapshot, so only the latest
 * one matters: a burst of sets — memo keystrokes, audio playback ticks — lands
 * as one write per window instead of one per set.
 */
const WRITE_DELAY = 300;

/** Every live storage's drain, so a caller can force pending writes out. */
const drains = new Set<() => Promise<void>>();

/** Write every queued snapshot now. Call before a reload that must not race. */
export const flushPersistedWrites = async (): Promise<void> => {
  await Promise.all([...drains].map((drain) => drain()));
};

export const createPersistedStorage = <T>(
  storeOrLoader: Store | (() => Promise<Store>),
): PersistStorage<T> => {
  let hydrated = false;
  let pending: Promise<Store> | null = null;
  const getStore = (): Promise<Store> => {
    if (typeof storeOrLoader !== "function") return Promise.resolve(storeOrLoader);
    pending ??= storeOrLoader();
    return pending;
  };

  let queued: { name: string; value: StorageValue<T> } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Writes go through one chain so a slow save can never interleave with the
  // next one; a failed write drops its snapshot instead of stalling the rest.
  let writing: Promise<void> = Promise.resolve();

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    writing = writing.catch(() => undefined).then(task).catch(() => undefined);
    return writing;
  };

  const flush = (): void => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    const next = queued;
    if (!next) return;
    queued = null;
    void enqueue(async () => {
      const store = await getStore();
      await store.set(next.name, next.value);
      await store.save();
    });
  };

  const drain = async (): Promise<void> => {
    flush();
    await writing;
  };

  drains.add(drain);

  if (typeof window !== "undefined") {
    // The main window hides rather than unloads, so a hidden document and a
    // losing focus are the points where a suspended app must have written.
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    window.addEventListener("blur", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }

  return {
    getItem: async (name: string): Promise<StorageValue<T> | null> => {
      const value = (await (await getStore()).get<StorageValue<T>>(name)) ?? null;
      hydrated = true;
      return value;
    },

    setItem: async (name: string, value: StorageValue<T>): Promise<void> => {
      if (!hydrated) return;
      queued = { name, value };
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, WRITE_DELAY);
    },

    removeItem: async (name: string): Promise<void> => {
      // Drop any snapshot still queued for this name, and queue the delete
      // behind any write already in flight, so a clear cannot be undone by a
      // snapshot that was on its way out.
      queued = null;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      await enqueue(async () => {
        const store = await getStore();
        await store.delete(name);
        await store.save();
      });
    },
  };
};

/**
 * Persist to one Tauri store file, e.g. `createFileStorage<T>("tasks.json")`.
 * The file is only opened on first read/write.
 */
export const createFileStorage = <T>(fileName: string): PersistStorage<T> =>
  createPersistedStorage<T>(() => load(fileName));

import { load, type Store } from "@tauri-apps/plugin-store";
import type { PersistStorage, StorageValue } from "zustand/middleware";

/**
 * Wraps a Tauri store as a zustand `PersistStorage`.
 *
 * zustand persists on every `set`, including sets that fire before its async
 * hydration has read the stored value. Writing then would clobber the file
 * with the store's initial defaults, so `setItem` is dropped until the first
 * `getItem` resolves. `removeItem` (an explicit clear) is always honored.
 */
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

  return {
    getItem: async (name: string): Promise<StorageValue<T> | null> => {
      const value = (await (await getStore()).get<StorageValue<T>>(name)) ?? null;
      hydrated = true;
      return value;
    },

    setItem: async (name: string, value: StorageValue<T>): Promise<void> => {
      if (!hydrated) return;
      const store = await getStore();
      await store.set(name, value);
      await store.save();
    },

    removeItem: async (name: string): Promise<void> => {
      const store = await getStore();
      await store.delete(name);
      await store.save();
    },
  };
};

/**
 * Persist to one Tauri store file, e.g. `createFileStorage<T>("tasks.json")`.
 * The file is only opened on first read/write.
 */
export const createFileStorage = <T>(fileName: string): PersistStorage<T> =>
  createPersistedStorage<T>(() => load(fileName));

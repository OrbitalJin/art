import { load } from "@tauri-apps/plugin-store";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { SessionData } from "./types";
import {
  fromSessionFile,
  SESSION_FILE_VERSION,
  toStoredSession,
  uiMessagesOf,
  type StoredSessionData,
} from "./stored";

const sessionFile = (id: string) => `sessions/${id}.json`;

/** Writes are fire-and-forget in the store, but reads must see the latest one. */
const pendingWrites = new Map<string, Promise<void>>();

const settle = async (id: string): Promise<void> => {
  const pending = pendingWrites.get(id);
  if (!pending) return;
  try {
    await pending;
  } catch {
    // A failed write leaves the previous file; read that instead of failing.
  }
};

const readStoredFile = async (id: string): Promise<StoredSessionData | null> => {
  await settle(id);
  const file = await (await load(sessionFile(id))).get<StoredSessionData>("data");
  if (!file) return null;
  if ((file.version ?? 0) < SESSION_FILE_VERSION) {
    throw new Error(
      `Session ${id} was written by an older version of Art and cannot be loaded.`,
    );
  }
  return file;
};

export const readSessionData = async (
  id: string,
): Promise<SessionData | null> => {
  const file = await readStoredFile(id);
  return file ? fromSessionFile(file) : null;
};

/** The session's on-disk messages in the SDK shape, for chat hydration. */
export const readStoredMessages = async (
  id: string,
): Promise<ChatUIMessage[]> => {
  const file = await readStoredFile(id);
  return file ? uiMessagesOf(file) : [];
};

export const writeSessionData = (
  id: string,
  data: SessionData,
): Promise<void> => {
  const run = (async () => {
    const store = await load(sessionFile(id));
    await store.set("data", toStoredSession(data));
    await store.save();
  })();

  pendingWrites.set(id, run);
  const clear = () => {
    if (pendingWrites.get(id) === run) pendingWrites.delete(id);
  };
  run.then(clear, clear);
  return run;
};

export const clearSessionData = async (id: string): Promise<void> => {
  await settle(id);
  pendingWrites.delete(id);
  const store = await load(sessionFile(id));
  await store.clear();
  await store.save();
};

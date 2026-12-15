import { load } from "@tauri-apps/plugin-store";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { SessionData } from "./types";
import {
  fromSessionFile,
  toStoredSession,
  uiMessagesOf,
  type SessionFile,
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

export interface ReadSessionResult {
  data: SessionData;
  /** True when the file was the old shape and should be rewritten once. */
  migrated: boolean;
}

export const readSessionData = async (
  id: string,
): Promise<ReadSessionResult | null> => {
  await settle(id);
  const file = await (await load(sessionFile(id))).get<SessionFile>("data");
  return file ? fromSessionFile(file) : null;
};

/** The session's on-disk messages in the SDK shape, for chat hydration. */
export const readStoredMessages = async (
  id: string,
): Promise<ChatUIMessage[]> => {
  await settle(id);
  const file = await (await load(sessionFile(id))).get<SessionFile>("data");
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

import { appDataDir, join } from "@tauri-apps/api/path";
import { copyFile, exists, mkdir, readDir } from "@tauri-apps/plugin-fs";
import { load } from "@tauri-apps/plugin-store";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { backupSessionFiles } from "./backup";
import type { SessionData } from "./types";
import {
  fromSessionFile,
  migrateSessionFiles,
  needsMigration,
  toStoredSession,
  uiMessagesOf,
  SESSION_FILE_VERSION,
  type MigrationResult,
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
  if (!file) return null;
  if (needsMigration(file)) {
    throw new Error(
      `Session ${id} is still in the old format; run the boot migration first.`,
    );
  }
  return fromSessionFile(file);
};

/** The session's on-disk messages in the SDK shape, for chat hydration. */
export const readStoredMessages = async (
  id: string,
): Promise<ChatUIMessage[]> => {
  await settle(id);
  const file = await (await load(sessionFile(id))).get<SessionFile>("data");
  if (!file) return [];
  if (needsMigration(file)) {
    throw new Error(
      `Session ${id} is still in the old format; run the boot migration first.`,
    );
  }
  return uiMessagesOf(file);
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

/**
 * Every session file the store directory contains, including files that are
 * no longer in the index, so a restored index still finds upgraded data.
 * Falls back to the indexed ids if the directory cannot be listed.
 */
export const storedSessionIds = async (
  fallback: string[],
): Promise<string[]> => {
  try {
    const dir = await join(await appDataDir(), "sessions");
    const entries = await readDir(dir);
    return entries.flatMap((entry) => {
      if (
        !entry.isFile ||
        !entry.name?.endsWith(".json") ||
        entry.name === "index.json"
      ) {
        return [];
      }
      return [entry.name.slice(0, -".json".length)];
    });
  } catch (error) {
    console.error(
      "Could not list session files; using the session index.",
      error,
    );
    return fallback;
  }
};

/** Where the one-time pre-migration copy of `sessions/` lands. */
const SESSION_BACKUP_DIR = "sessions-backup";

/**
 * Copy `sessions/` aside before the first conversion. A successful export of
 * the copy is not enough to protect against a lossy-but-successful migration:
 * if this throws, the migration is allowed to fail and retry, because
 * converting without a safety copy is the one unrecoverable outcome.
 */
const backUpSessions = async (): Promise<void> => {
  const root = await appDataDir();
  const copied = await backupSessionFiles(
    {
      exists,
      mkdir: (dir) => mkdir(dir, { recursive: true }),
      list: async (dir) =>
        (await readDir(dir)).flatMap((entry) =>
          entry.isFile && entry.name ? [entry.name] : [],
        ),
      copy: (from, to) => copyFile(from, to),
    },
    await join(root, "sessions"),
    await join(root, SESSION_BACKUP_DIR),
  );

  if (copied) {
    console.info(`Backed up session files to ${SESSION_BACKUP_DIR}.`);
  }
};

/**
 * Upgrade every stored session once. Runs before the app renders on the first
 * boot after an update; the caller records completion when `failed` is 0.
 */
export const migrateStoredSessions = async (
  ids: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<MigrationResult> => {
  if (ids.length > 0) await backUpSessions();

  const result = await migrateSessionFiles(
    ids,
    {
      read: async (id) => {
        await settle(id);
        return (
          (await (await load(sessionFile(id))).get<SessionFile>("data")) ??
          null
        );
      },
      write: (id, data) => writeSessionData(id, data),
    },
    onProgress,
  );

  if (result.migrated > 0) {
    console.info(
      `Migrated ${result.migrated} session file(s) to v${SESSION_FILE_VERSION}.`,
    );
  }
  if (result.failed > 0) {
    console.error(
      `${result.failed} session file(s) could not be migrated; will retry next boot.`,
    );
  }

  return result;
};

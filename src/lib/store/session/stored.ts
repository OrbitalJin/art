import {
  legacyToUI,
  sanitizeUIMessage,
  uiToLegacy,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import type { Message, ScopeEvent, SessionData } from "./types";

/** Current on-disk session schema. */
export const SESSION_FILE_VERSION = 2;

/**
 * The on-disk shape: SDK UI messages.
 *
 * `version` is `number` rather than the literal so a newer build's file can be
 * read forward-compatibly instead of being mistaken for the legacy shape.
 */
export interface StoredSessionData {
  version: number;
  messages: ChatUIMessage[];
  events?: ScopeEvent[];
}

/** What older builds wrote: the bespoke message shape, with no `version`. */
export interface LegacySessionData {
  messages: Message[];
  events?: ScopeEvent[];
}

export type SessionFile = StoredSessionData | LegacySessionData;

const versionOf = (file: SessionFile): number =>
  "version" in file && typeof file.version === "number" ? file.version : 1;

export const isStoredSession = (
  file: SessionFile,
): file is StoredSessionData => versionOf(file) >= 2;

/** True when the file predates the current schema and should be rewritten. */
export const needsMigration = (file: SessionFile): boolean =>
  versionOf(file) < SESSION_FILE_VERSION;

/**
 * On-disk to SDK messages. This is the one place a session file becomes UI
 * messages: v1 is converted from the bespoke shape, v2+ is sanitized.
 */
export const uiMessagesOf = (file: SessionFile): ChatUIMessage[] => {
  if (isStoredSession(file)) {
    return file.messages.map(sanitizeUIMessage);
  }
  return file.messages.map((message) => legacyToUI(message));
};

/** The in-memory transcript and whether the file needs a one-time rewrite. */
export const fromSessionFile = (
  file: SessionFile,
): { data: SessionData; migrated: boolean } => ({
  data: {
    messages: uiMessagesOf(file).map((message) => uiToLegacy(message)),
    events: file.events,
  },
  migrated: needsMigration(file),
});

/** The in-memory transcript to the current on-disk shape. */
export const toStoredSession = (data: SessionData): StoredSessionData => ({
  version: SESSION_FILE_VERSION,
  messages: uiMessagesOf(data),
  events: data.events,
});

export interface SessionFileStore {
  read: (id: string) => Promise<SessionFile | null>;
  write: (id: string, data: SessionData) => Promise<void>;
}

export interface MigrationResult {
  migrated: number;
  failed: number;
}

/**
 * Upgrade every listed session once. A failure on one file is logged and does
 * not stop the rest. The caller records completion only when `failed` is 0.
 */
export const migrateSessionFiles = async (
  ids: string[],
  store: SessionFileStore,
  onProgress?: (done: number, total: number) => void,
): Promise<MigrationResult> => {
  let migrated = 0;
  let failed = 0;
  let done = 0;

  for (const id of ids) {
    try {
      const file = await store.read(id);
      if (file && needsMigration(file)) {
        await store.write(id, fromSessionFile(file).data);
        migrated += 1;
      }
    } catch (error) {
      failed += 1;
      console.error(`Session migration failed for ${id}`, error);
    } finally {
      done += 1;
      onProgress?.(done, ids.length);
    }
  }

  return { migrated, failed };
};

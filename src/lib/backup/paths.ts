/**
 * What a backup contains, relative to `BaseDirectory.AppData`.
 *
 * Only user data — no caches, cookies, webview storage, logs, or the legacy
 * blobs (`sessions.json`, `notes.json`, `transcripts.json`, `attachments/`)
 * that were superseded by the current layout.
 */
export const BACKUP_FILES = [
  "settings.json",
  "tasks.json",
  "intervals.json",
  "prompts.json",
  "memory.json",
  "sessions/index.json",
] as const;

export const BACKUP_DIRS = ["sessions", "journal"] as const;

/** Store keys whose state holds credentials; stripped unless asked for. */
export const SECRET_STATE_KEYS = ["artKey", "ownKeys"] as const;

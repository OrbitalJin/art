import {
  legacyToUI,
  sanitizeUIMessage,
  uiToLegacy,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import type { Message, ScopeEvent, SessionData } from "./types";

export const SESSION_FILE_VERSION = 2;

/** The on-disk shape: SDK UI messages. */
export interface StoredSessionData {
  version: typeof SESSION_FILE_VERSION;
  messages: ChatUIMessage[];
  events?: ScopeEvent[];
}

/** What older builds wrote: the bespoke message shape. */
export interface LegacySessionData {
  messages: Message[];
  events?: ScopeEvent[];
}

export type SessionFile = StoredSessionData | LegacySessionData;

export const isStoredSession = (
  file: SessionFile,
): file is StoredSessionData =>
  "version" in file && file.version === SESSION_FILE_VERSION;

/**
 * On-disk to SDK messages. Migrates the old shape and strips stuck partials;
 * this is the one place a session file becomes UI messages.
 */
export const uiMessagesOf = (file: SessionFile): ChatUIMessage[] =>
  isStoredSession(file)
    ? file.messages.map(sanitizeUIMessage)
    : file.messages.map((message) => legacyToUI(message));

/** The in-memory transcript and whether the file needs a one-time rewrite. */
export const fromSessionFile = (
  file: SessionFile,
): { data: SessionData; migrated: boolean } => ({
  data: {
    messages: uiMessagesOf(file).map((message) => uiToLegacy(message)),
    events: file.events,
  },
  migrated: !isStoredSession(file),
});

/** The in-memory transcript to the on-disk shape. */
export const toStoredSession = (data: SessionData): StoredSessionData => ({
  version: SESSION_FILE_VERSION,
  messages: uiMessagesOf(data),
  events: data.events,
});

import {
  sanitizeUIMessage,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import type { ScopeEvent, SessionData } from "./types";

/** Current on-disk session schema. */
export const SESSION_FILE_VERSION = 2;

/**
 * The on-disk shape: SDK UI messages.
 *
 * `version` is `number` rather than the literal so a newer build's file can be
 * read forward-compatibly.
 */
export interface StoredSessionData {
  version: number;
  messages: ChatUIMessage[];
  events?: ScopeEvent[];
}

/** On-disk to SDK messages: the current shape is only sanitized. */
export const uiMessagesOf = (file: StoredSessionData): ChatUIMessage[] =>
  file.messages.map(sanitizeUIMessage);

/** The in-memory transcript. */
export const fromSessionFile = (file: StoredSessionData): SessionData => ({
  messages: uiMessagesOf(file),
  events: file.events,
});

/** The in-memory transcript to the current on-disk shape. */
export const toStoredSession = (data: SessionData): StoredSessionData => ({
  version: SESSION_FILE_VERSION,
  messages: data.messages.map(sanitizeUIMessage),
  events: data.events,
});

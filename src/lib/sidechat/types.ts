import type { Chat } from "@ai-sdk/react";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { ModelId } from "@/lib/ai/models";

/** The transient chat and hidden seed a target builds when it opens. */
export interface SideChatCreated {
  chat: Chat<ChatUIMessage>;
  /** Leading seed messages hidden from the aside transcript. */
  seedCount: number;
}

/**
 * A narrow adapter that lets the side-chat provider, dock, and panel stay
 * target-agnostic. A session target keys by `session:<id>`; future page
 * targets can key by `page:<id>` and supply their own context and transport.
 */
export interface SideChatTarget {
  /** Stable identity; a changed key discards the current aside. */
  readonly key: string;
  readonly title: string;
  /** Short secondary line under the title, e.g. the active thread/page title. */
  readonly subtitle: string;
  readonly placeholder: string;
  readonly starters: readonly string[];
  /** Model named on replies that carry no model id of their own. */
  readonly fallbackModelId: ModelId;
  readonly readOnly: boolean;
  /** Hint shown under an empty aside, e.g. how to reopen it. */
  readonly emptyHint: string;
  /** Whether the target still exists; an unavailable target is discarded. */
  isAvailable: () => boolean;
  /** Build the transient chat and its hidden seed context. */
  create: () => SideChatCreated | null;
  /** Inline guard error blocking a send, or null when allowed. */
  guardError: (chat: Chat<ChatUIMessage>) => string | null;
  /** Send one trimmed user turn; resolves to an inline error or null. */
  send: (chat: Chat<ChatUIMessage>, text: string) => Promise<string | null>;
}

export interface SideChatState {
  target: SideChatTarget;
  chat: Chat<ChatUIMessage>;
  /** Seed messages are hidden context; turns start after this index. */
  seedCount: number;
  /** Whether the dock is showing. Transient, never persisted. */
  visible: boolean;
  /** Bumped when the aside input should take focus again. */
  focusToken: number;
  /** Inline send error; stream errors come from the chat itself. */
  error: string | null;
}

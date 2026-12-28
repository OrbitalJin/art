import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerViewport,
  useMessageScroller,
} from "@/components/ui/message-scroller";
import WelcomeMessage from "../welcome";
import { MessageBroker } from "./broker";
import { MessageRail } from "./rail";
import { BranchOriginMarker } from "./markers/branch-origin";
import { ScopeMarker, SettingsChangesMarker } from "./markers/scope";
import {
  createdAtOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import type { ScopeEvent } from "@/lib/store/session/types";
import { useSession } from "@/lib/store/session/data-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useChatInput } from "@/contexts/chat-context";
import { useChatStream } from "@/hooks/use-chat-stream";

interface Props {
  messages: readonly ChatUIMessage[];
}

/** A message, a scope change, or a run of scope changes, in timeline order. */
type TimelineItem =
  | { kind: "message"; message: ChatUIMessage }
  | { kind: "event"; event: ScopeEvent }
  | { kind: "settings-group"; events: ScopeEvent[] };

const isSettingsChange = (event: ScopeEvent): boolean =>
  event.kind === "access" || event.kind === "tool";

const buildTimeline = (
  messages: readonly ChatUIMessage[],
  events: readonly ScopeEvent[],
): TimelineItem[] => {
  if (events.length === 0) {
    return messages.map((message) => ({ kind: "message", message }));
  }

  const ordered = [...events].sort((a, b) => a.at - b.at);
  const items: TimelineItem[] = [];
  let cursor = 0;

  const pushEvent = (event: ScopeEvent) => {
    if (isSettingsChange(event)) {
      const previous = items[items.length - 1];
      if (previous?.kind === "settings-group") {
        items[items.length - 1] = {
          kind: "settings-group",
          events: [...previous.events, event],
        };
        return;
      }
      if (
        previous?.kind === "event" &&
        isSettingsChange(previous.event)
      ) {
        items[items.length - 1] = {
          kind: "settings-group",
          events: [previous.event, event],
        };
        return;
      }
    }
    items.push({ kind: "event", event });
  };

  for (const message of messages) {
    const at = createdAtOf(message) ?? Number.POSITIVE_INFINITY;
    while (cursor < ordered.length && ordered[cursor].at <= at) {
      pushEvent(ordered[cursor]);
      cursor += 1;
    }
    items.push({ kind: "message", message });
  }

  for (; cursor < ordered.length; cursor += 1) {
    pushEvent(ordered[cursor]);
  }

  return items;
};

/** How close to the end still counts as "following the stream". */
const STICK_THRESHOLD = 48;

const getViewport = () =>
  document.querySelector<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  );

/**
 * Keep the view pinned to the end while content streams in, but only while the
 * reader is already there.
 *
 * The scroller's built-in auto-scroll measures `scrollHeight` inside its
 * ResizeObserver callback, where WebKit still reports the pre-growth value. It
 * therefore scrolls to the *previous* bottom, the reader ends up short of the
 * stream, and the view silently stops following. Following from the commit
 * that changed the messages — measured after paint — keeps it honest.
 */
const StickToEnd: React.FC<{ signature: unknown }> = ({ signature }) => {
  const stickRef = useRef(true);

  const follow = useCallback(() => {
    if (!stickRef.current) return;
    const viewport = getViewport();
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, []);

  // The reader is "following" while the end is in view. Only the reader's own
  // scrolling changes this; our programmatic scrolls land at the end.
  useEffect(() => {
    const viewport = getViewport();
    if (!viewport) return;

    const sync = () => {
      stickRef.current =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <=
        STICK_THRESHOLD;
    };

    viewport.addEventListener("scroll", sync, { passive: true });
    return () => viewport.removeEventListener("scroll", sync);
  }, []);

  // A message or part landed: follow it when the reader is at the end. Passive
  // effects run after paint, so the scroller reports its freshly laid-out
  // height rather than the pre-growth value its own observers see.
  useEffect(() => {
    follow();
  }, [signature, follow]);

  // The viewport itself can resize — the composer grows a status bar while
  // streaming — which moves the end without changing the messages.
  useEffect(() => {
    const viewport = getViewport();
    if (!viewport || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(follow);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [follow]);

  return null;
};

const SessionScrollSync: React.FC = () => {
  const { scrollToEnd } = useMessageScroller();

  // Jump to the end when the active session changes. Subscribe to the store
  // instead of diffing a previous `activeId` in a ref: the subscription fires
  // only on actual transitions, with no extra render.
  useEffect(
    () =>
      useSessionIndex.subscribe((state, prev) => {
        if (state.activeId !== prev.activeId) scrollToEnd();
      }),
    [scrollToEnd],
  );

  return null;
};

export const MessageList: React.FC<Props> = ({ messages }) => {
  const { prompt } = useChatInput();
  const { isSending } = useChatStream();
  const activeId = useSessionIndex((state) => state.activeId);
  const data = useSession(activeId);

  const timeline = useMemo(
    () => buildTimeline(messages, data?.events ?? []),
    [messages, data?.events],
  );

  if (messages.length === 0 && prompt.length === 0) {
    return (
      <div className="relative flex flex-1 flex-col overflow-hidden px-4 select-none">
        <WelcomeMessage />
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col min-w-0 overflow-x-hidden select-none @container">
      <SessionScrollSync />
      <StickToEnd signature={messages} />
      <MessageScroller className="flex-1">
        <MessageScrollerViewport>
          <MessageScrollerContent
            aria-busy={isSending}
            className="mx-auto w-full min-w-0 max-w-3xl overflow-x-hidden px-2 my-8 select-text"
          >
            <BranchOriginMarker />
            {timeline.map((item) => {
              if (item.kind === "message") {
                return (
                  <MessageScrollerItem
                    key={item.message.id}
                    messageId={item.message.id}
                  >
                    <MessageBroker {...item.message} />
                  </MessageScrollerItem>
                );
              }
              if (item.kind === "settings-group") {
                return (
                  <div key={`settings-${item.events[0].id}`} className="-my-2">
                    <SettingsChangesMarker events={item.events} />
                  </div>
                );
              }
              return (
                <div key={item.event.id} className="-my-2">
                  <ScopeMarker event={item.event} />
                </div>
              );
            })}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton variant="outline" />
        <MessageRail messages={messages} />
      </MessageScroller>
    </div>
  );
};

import React, { useEffect, useMemo, useRef } from "react";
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
import { ScopeMarker } from "./markers/scope";
import type { Message, ScopeEvent } from "@/lib/store/session/types";
import { useSession } from "@/lib/store/session/data-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useChatInput } from "@/contexts/chat-context";
import { useChatStream } from "@/hooks/use-chat-stream";
import type { ComposerHandle } from "../composer/editor";

interface Props {
  messages: readonly Message[];
  composerRef: React.RefObject<ComposerHandle | null>;
}

/** A message or a scope change, in timeline order. */
type TimelineItem =
  | { kind: "message"; message: Message }
  | { kind: "event"; event: ScopeEvent };

const buildTimeline = (
  messages: readonly Message[],
  events: readonly ScopeEvent[],
): TimelineItem[] => {
  if (events.length === 0) {
    return messages.map((message) => ({ kind: "message", message }));
  }

  const ordered = [...events].sort((a, b) => a.at - b.at);
  const items: TimelineItem[] = [];
  let cursor = 0;

  // Back-to-back access changes are one decision, not several: keep only the
  // latest so flipping through modes doesn't litter the thread.
  const pushEvent = (event: ScopeEvent) => {
    const prev = items[items.length - 1];
    if (
      event.kind === "access" &&
      prev?.kind === "event" &&
      prev.event.kind === "access"
    ) {
      items[items.length - 1] = { kind: "event", event };
      return;
    }
    items.push({ kind: "event", event });
  };

  for (const message of messages) {
    const at = message.createdAt ?? Number.POSITIVE_INFINITY;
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

const SessionScrollSync: React.FC = () => {
  const activeId = useSessionIndex((s) => s.activeId);
  const { scrollToEnd } = useMessageScroller();
  const prevActiveIdRef = useRef(activeId);

  useEffect(() => {
    if (prevActiveIdRef.current !== activeId) {
      prevActiveIdRef.current = activeId;
      scrollToEnd();
    }
  }, [activeId, scrollToEnd]);

  return null;
};

export const MessageList: React.FC<Props> = ({ messages, composerRef }) => {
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
        <WelcomeMessage composerRef={composerRef} />
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col min-w-0 overflow-x-hidden select-none @container">
      <SessionScrollSync />
      <MessageScroller className="flex-1">
        <MessageScrollerViewport>
          <MessageScrollerContent
            aria-busy={isSending}
            className="mx-auto w-full min-w-0 max-w-3xl overflow-x-hidden select-text my-8"
          >
            <BranchOriginMarker />
            {timeline.map((item) =>
              item.kind === "message" ? (
                <MessageScrollerItem
                  key={item.message.id}
                  messageId={item.message.id}
                >
                  <MessageBroker {...item.message} />
                </MessageScrollerItem>
              ) : (
                <div key={item.event.id} className="-my-2">
                  <ScopeMarker event={item.event} />
                </div>
              ),
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton variant="outline" />
        <MessageRail messages={messages} />
      </MessageScroller>
    </div>
  );
};

import { useEffect } from "react";
import { useSideChat } from "@/contexts/side-chat-context";
import type { SideChatState, SideChatTarget } from "@/lib/sidechat/types";

/**
 * Shared host wiring for a page's active side-chat target: scope the aside to
 * the target key, refresh same-key metadata, hide (without discarding) when
 * leaving the page, and expose the toggle/dock handlers. Hosts only render the
 * top-bar button and dock; the target adapter owns everything else.
 */
export const useSideChatTarget = (target: SideChatTarget | null) => {
  const {
    sideChat,
    toggleSideChat,
    showSideChat,
    hideSideChat,
    discardSideChat,
    syncSideChatTarget,
    sendSideChat,
    stopSideChat,
  } = useSideChat();

  const targetKey = target?.key ?? null;

  useEffect(() => {
    syncSideChatTarget(target);
  }, [target, syncSideChatTarget]);

  // Leaving the host hides the aside without discarding its transient chat,
  // so returning to the same target can reopen it.
  useEffect(() => () => hideSideChat(), [hideSideChat]);

  const sideChatForTarget: SideChatState | null =
    sideChat && sideChat.target.key === targetKey ? sideChat : null;
  const visible = Boolean(sideChatForTarget?.visible);

  return {
    target,
    sideChat: sideChatForTarget,
    visible,
    toggle: () => {
      if (target) toggleSideChat(target);
    },
    show: () => {
      if (target) showSideChat(target);
      else showSideChat();
    },
    hide: hideSideChat,
    discard: discardSideChat,
    send: sendSideChat,
    stop: stopSideChat,
  };
};

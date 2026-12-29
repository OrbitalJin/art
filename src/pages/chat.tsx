import { MessageList } from "@/components/chat/messages/list";
import { SidebarContent } from "@/components/chat/sidebar/content";
import { Composer } from "@/components/chat/composer/composer";
import type { ComposerHandle } from "@/components/chat/composer/editor";
import { ContextRail } from "@/components/rail/context-rail";
import { SideChatDock } from "@/components/sidechat/side-chat-dock";
import { MessageScrollerProvider } from "@/components/ui/message-scroller";
import { PageFrame, TopBarActionButton } from "@/layout/frame";
import { Check, PanelRight, PanelRightOpen } from "lucide-react";
import { formatDate, formatMessageTime } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useChatMessages } from "@/contexts/chat-context";
import { useSideChat } from "@/contexts/side-chat-context";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { sessionSideChatTarget } from "@/lib/ai/chat/sidechat";
import {
  createSession,
  toggleSessionSettled,
} from "@/lib/store/session/commands";
import { shortcutKeys } from "@/lib/shortcuts";

export const Chat = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { messages } = useChatMessages();
  const {
    sideChat,
    toggleSideChat,
    hideSideChat,
    discardSideChat,
    syncSideChatTarget,
    sendSideChat,
    stopSideChat,
  } = useSideChat();
  const chatState = useUIStateStore((state) => state.chatState);
  const setChatState = useUIStateStore((state) => state.setChatState);
  const composerRef = useRef<ComposerHandle | null>(null);
  const didSyncRef = useRef<string | null>(null);
  const hydrated = useSessionIndex((s) => s.hydrated);
  const settledAt = useSessionIndex((s) => {
    const id = sessionId ?? s.activeId;
    return id ? s.getMeta(id)?.settledAt : undefined;
  });
  const title = useSessionIndex((s) => {
    const id = sessionId ?? s.activeId;
    return (id ? s.getMeta(id)?.title : undefined) ?? "Sessions";
  });
  const targetMeta = useSessionIndex((s) => {
    const id = sessionId ?? s.activeId;
    return id ? s.getMeta(id) : undefined;
  });
  const sideChatTarget = targetMeta
    ? sessionSideChatTarget(targetMeta.id)
    : null;
  const sideChatTargetKey = sideChatTarget?.key ?? null;
  const [sidebarQuery, setSidebarQuery] = useState("");

  // The route owns which session is open. Without an id, resolve the active or
  // most recent session and put its id in the URL so links are shareable.
  useEffect(() => {
    if (!hydrated) return;
    const store = useSessionIndex.getState();
    const syncKey = sessionId ?? "";
    if (didSyncRef.current === syncKey) return;
    didSyncRef.current = syncKey;

    if (sessionId) {
      if (!store.getMeta(sessionId)) {
        navigate("/session", { replace: true });
        return;
      }
      store.setActive(sessionId);
      return;
    }

    const active = store.activeId ? store.getMeta(store.activeId) : undefined;
    if (active) {
      navigate(`/session/${active.id}`, { replace: true });
      return;
    }

    const latest = store.sessions
      .filter(
        (session) =>
          !session.archived && !session.settledAt && !session.readOnly
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (latest) {
      navigate(`/session/${latest.id}`, { replace: true });
      return;
    }

    const id = createSession();
    navigate(`/session/${id}`, { replace: true });
  }, [sessionId, navigate, hydrated]);

  const isOpen = chatState.sidebarOpen;
  const setIsOpen = (open: boolean) => {
    setChatState({ sidebarOpen: open });
  };

  // The page owns which target the aside is scoped to: a changed or missing
  // session discards it, while leaving the page only hides it.
  useEffect(() => {
    syncSideChatTarget(sideChatTargetKey);
  }, [sideChatTargetKey, syncSideChatTarget]);

  // Leaving Chat hides the aside without discarding its transient chat, so
  // returning to the same session can reopen the hidden conversation.
  useEffect(() => () => hideSideChat(), [hideSideChat]);

  const focusMainComposer = () => composerRef.current?.focus();

  const sideChatForTarget =
    sideChat && sideChat.target.key === sideChatTargetKey ? sideChat : null;
  const sideChatVisible = Boolean(sideChatForTarget?.visible);
  const sideChatLabel = sideChatVisible
    ? "Hide side chat"
    : sideChatForTarget
      ? "Show side chat"
      : "Open side chat";

  useHotkey(shortcutKeys("focusComposer"), () => composerRef.current?.focus());

  // Page-scoped create: on this page the new-item key makes a session.
  useHotkey(shortcutKeys("newItem"), () =>
    navigate(`/session/${createSession("Quick Session")}`),
  );

  return (
    <PageFrame
      title={title}
      sidebarOpen={isOpen}
      onSidebarOpenChange={setIsOpen}
      sidebar={
        <SidebarContent query={sidebarQuery} setQuery={setSidebarQuery} />
      }
      actions={
        <TopBarActionButton
          label={sideChatLabel}
          icon={sideChatVisible ? PanelRight : PanelRightOpen}
          active={sideChatVisible}
          onClick={() => {
            if (sideChatTarget) toggleSideChat(sideChatTarget);
          }}
        />
      }
      dock={
        sideChatForTarget?.visible ? (
          <SideChatDock
            sideChat={sideChatForTarget}
            onHide={hideSideChat}
            onClose={() => {
              discardSideChat();
              focusMainComposer();
            }}
            onSend={sendSideChat}
            onStop={stopSideChat}
          />
        ) : undefined
      }
    >
      <div
        data-chat-thread
        className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden selection:bg-primary/50"
      >
        <MessageScrollerProvider
          autoScroll={true}
          defaultScrollPosition="end"
          scrollPreviousItemPeek={64}
        >
          <MessageList messages={messages} />
          {settledAt ? (
            <div className="mx-auto flex w-full max-w-3xl shrink-0 justify-center px-2 pb-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card py-1 pl-2.5 pr-1 text-2xs text-content-secondary">
                <span
                  aria-hidden
                  className="flex size-4 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
                >
                  <Check className="size-2.5" strokeWidth={2.5} />
                </span>
                <span>
                  Settled at{" "}
                  <time
                    dateTime={new Date(settledAt).toISOString()}
                    title={formatDate(settledAt)}
                  >
                    {formatMessageTime(settledAt)}
                  </time>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    toggleSessionSettled(
                      useSessionIndex.getState().activeId ?? sessionId ?? ""
                    )
                  }
                  className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-2xs font-semibold text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  Reopen
                </button>
              </div>
            </div>
          ) : null}
          <Composer composerRef={composerRef} />
        </MessageScrollerProvider>
      </div>
      <ContextRail />
    </PageFrame>
  );
};

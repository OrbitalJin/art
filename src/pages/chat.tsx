import { MessageList } from "@/components/chat/messages/list";
import { SidebarContent } from "@/components/chat/sidebar/content";
import { Composer } from "@/components/chat/composer/composer";
import type { ComposerHandle } from "@/components/chat/composer/editor";
import { FeatureSidebar } from "@/components/ui/feature-sidebar";
import { ContextRail } from "@/components/rail/context-rail";
import { ThreadHeader } from "@/components/chat/thread-header";
import { MessageScrollerProvider } from "@/components/ui/message-scroller";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useChatMessages } from "@/contexts/chat-context";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { createSession } from "@/lib/store/session/commands";
import { shortcutKeys } from "@/lib/shortcuts";

export const Chat = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { messages } = useChatMessages();
  const chatState = useUIStateStore((state) => state.chatState);
  const setChatState = useUIStateStore((state) => state.setChatState);
  const composerRef = useRef<ComposerHandle | null>(null);
  const didSyncRef = useRef<string | null>(null);
  const hydrated = useSessionIndex((s) => s.hydrated);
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
          !session.archived && !session.settledAt && !session.readOnly,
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

  useHotkey(shortcutKeys("focusComposer"), () => composerRef.current?.focus());

  return (
    <div className="relative flex-1 flex flex-row min-w-0 select-none">
      <FeatureSidebar isOpen={isOpen} onOpenChange={setIsOpen}>
        <SidebarContent
          onClose={() => setIsOpen(false)}
          query={sidebarQuery}
          setQuery={setSidebarQuery}
        />
      </FeatureSidebar>
      <div
        data-chat-thread
        className="relative flex-1 flex flex-col selection:bg-primary/50 min-w-0 overflow-x-hidden pt-0 px-2"
      >
        <MessageScrollerProvider
          autoScroll={false}
          defaultScrollPosition="last-anchor"
          scrollPreviousItemPeek={64}
        >
          {messages.length > 0 && <ThreadHeader />}
          <MessageList messages={messages} />
          <Composer composerRef={composerRef} />
        </MessageScrollerProvider>
      </div>
      <ContextRail />
    </div>
  );
};

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useHasKey,
  useKeysLoading,
  useSettingsStore,
} from "@/lib/store/use-settings-store";
import { useChatInput, useSideChat } from "@/contexts/chat-context";
import { parseBtwCommand } from "@/lib/ai/chat/sidechat";
import { useChatStream } from "@/hooks/use-chat-stream";
import { JumpSelect } from "./jump-select";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { sessionActs } from "@/lib/store/session/scope";
import {
  branchSession,
  createSession,
  toggleSessionSettled,
} from "@/lib/store/session/commands";
import { createPage } from "@/lib/store/journal/commands";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useFrameLayout } from "@/layout/frame-context";
import { railPeek, railToggle } from "@/components/rail/floating-rail-state";
import { AccessControl } from "./access-control";
import { Attach } from "./attach";
import { StashDialogs } from "./stash/stash-dialogs";
import { KeyNotice } from "./key-notice";
import { useKeyNotice } from "./use-key-notice";
import { filesFromDataTransfer, useUpload } from "@/hooks/use-upload";
import { ComposerEditor, type ComposerHandle } from "./editor";
import type { SlashCommandId } from "./slash-commands";
import { ComposerAttachments } from "./attachments";
import { ComposerHints } from "./hints";
import { ModelControl } from "./model-control";
import { SendButton } from "./send-button";

interface Props {
  composerRef: React.RefObject<ComposerHandle | null>;
  className?: string;
}

export const Composer: React.FC<Props> = ({ composerRef, className }) => {
  const { prompt, setPrompt, attachments, sendMessage } = useChatInput();
  const { openSideChat } = useSideChat();
  const { ingest, remove, retry, pickFiles, ingestClipboardImage } = useUpload();
  const { abortStream, isSending } = useChatStream();
  const navigate = useNavigate();
  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen
  );
  const setChatState = useUIStateStore((state) => state.setChatState);
  const { toggleSidebar } = useFrameLayout();
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);
  const hasKey = useHasKey("gateway");
  const hasUploadKey = useHasKey("uploads");
  const keysLoading = useKeysLoading();
  const keyNotice = useKeyNotice();
  const session = useSessionIndex((state) =>
    state.sessions.find((s) => s.id === state.activeId)
  );

  const [dragging, setDragging] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);

  const acts = session ? sessionActs(session) : false;
  const hasAttachments = attachments.length > 0;
  const hasText = Boolean(prompt.trim());
  const uploading = attachments.some((a) => a.status === "uploading");
  const failed = attachments.some((a) => a.status === "error");
  const attachmentsPending = uploading || failed;
  const canSend = hasKey && !attachmentsPending && (hasText || hasAttachments);
  const canAcceptFiles = hasUploadKey && !isSending;
  const showHint = prompt.length === 0;

  const sendBlockReason = !hasKey
    ? "Add your API key to send"
    : uploading
    ? "Waiting for uploads to finish"
    : failed
    ? "Remove or retry the failed upload"
    : null;

  const placeholder = acts ? "Ask, or give the agent a task…" : "Ask anything.";

  const editorLabel = "Message";

  const openRail = (section: string | null) => {
    const tab = section === "plan" ? "overview" : section ?? "overview";
    setChatState(railPeek(tab));
  };

  const openSideChatFromComposer = (question?: string) => {
    const { railOpen, railPinned, railSection } =
      useUIStateStore.getState().chatState;
    void openSideChat({
      savedRail: {
        open: railOpen,
        section: railSection,
        pinned: railPinned,
      },
      question,
    });
    setChatState({ railOpen: true, railPinned: true });
  };

  const handleSend = () => {
    // `/btw` outranks the main composer's busy and approval guards: it opens
    // the side chat and never touches the main thread's stream or approval.
    const btw = parseBtwCommand(prompt);
    if (btw) {
      if (btw.rest !== prompt) setPrompt(btw.rest);
      openSideChatFromComposer(btw.question || undefined);
      return;
    }
    if (!canSend || isSending) return;
    sendMessage(prompt, attachments);
  };

  const runSlashCommand = (id: SlashCommandId) => {
    switch (id) {
      case "btw":
        openSideChatFromComposer();
        break;
      case "new":
        navigate(`/session/${createSession()}`);
        break;
      case "note":
        navigate(
          `/journal/${createPage(
            useJournalIndex.getState().currentWorkspace,
            "Quick Thought"
          )}`
        );
        break;
      case "task":
        navigate("/tasks?create=true");
        break;
      case "file":
        if (hasUploadKey && !isSending) void pickFiles();
        break;
      case "settings":
        setSettingsDialogOpen(true);
        break;
      case "sidebar":
        toggleSidebar();
        break;
      case "rail": {
        const chatState = useUIStateStore.getState().chatState;
        setChatState(railToggle(chatState));
        break;
      }
      case "archive":
        if (!session) break;
        useSessionIndex.getState().toggleArchived(session.id);
        toast.success(
          session.archived ? "Session restored." : "Session archived."
        );
        break;
      case "pin":
        if (!session) break;
        useSessionIndex.getState().togglePinned(session.id);
        toast.success(session.pinned ? "Session unpinned." : "Session pinned.");
        break;
      case "settle":
        if (!session) break;
        toggleSessionSettled(session.id);
        break;
      case "branch":
        if (!session) break;
        void branchSession(session.id).then((ok) =>
          ok
            ? toast.success("Session branched successfully.")
            : toast.error("Failed to branch session.")
        );
        break;
      case "model":
        if (session && !isSending) setModelPickerOpen(true);
        break;
      case "tools":
        openRail("tools");
        break;
      case "plan":
        openRail("plan");
        break;
    }
  };

  const handlePaste = (event: ClipboardEvent): boolean => {
    if (isSending) return false;

    const data = event.clipboardData;
    if (!data) return false;

    const files = filesFromDataTransfer(data);
    if (files.length) {
      if (!hasUploadKey) return false;
      event.preventDefault();
      ingest(files);
      return true;
    }

    const types = Array.from(data.types);
    if (types.includes("text/plain") || types.includes("text/html"))
      return false;
    if (!hasUploadKey) return false;

    void ingestClipboardImage();
    return true;
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!canAcceptFiles) return;
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    setDragging(false);
    if (!canAcceptFiles) return;

    const files = filesFromDataTransfer(event.dataTransfer);
    if (!files.length) return;

    event.preventDefault();
    ingest(files);
  };

  const handleSendClick = isSending ? () => abortStream() : handleSend;

  const dockClassName = cn(
    // A self-contained square card floating at the bottom of the main pane.
    "relative flex min-w-0 flex-col overflow-hidden rounded-lg",
    "border border-border bg-card shadow-[var(--shadow-panel)] transition-colors duration-200",
    dragging && "border-primary bg-accent"
  );

  return (
    <footer className={cn("shrink-0 pb-2", className)}>
      <div className="mx-auto flex w-full max-w-3xl flex-col px-2">
        {(!hasKey || !hasUploadKey) && !keysLoading && (
          <KeyNotice className="mb-2 rounded-lg border border-amber-500/30 bg-card px-3 py-2 text-xs text-content-secondary">
            {keyNotice} to start chatting and attach files.
          </KeyNotice>
        )}

        <div className="relative">
          {hasAttachments && (
            <div className="absolute inset-x-0 bottom-full z-10">
              <ComposerAttachments
                attachments={attachments}
                onRemove={remove}
                onRetry={retry}
              />
            </div>
          )}

          <div
            className={dockClassName}
            data-composer-dock
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="relative">
              <ComposerEditor
                key={session?.id ?? "composer"}
                ref={composerRef}
                value={prompt}
                onChange={setPrompt}
                placeholder={placeholder}
                ariaLabel={editorLabel}
                editable={hasKey}
                autoFocus
                onSend={handleSend}
                enterKeySends={enterKeySends}
                onPaste={handlePaste}
                onSlashCommand={runSlashCommand}
              />
              {showHint && <ComposerHints />}
            </div>

            <div className="flex h-[34px] items-center justify-between gap-2 px-2 pb-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <Attach />
                {session && (
                  <AccessControl
                    sessionId={session.id}
                    mode={session.accessMode ?? "confirm"}
                    disabled={isSending}
                  />
                )}
              </div>
              <div className="flex min-w-0 items-center gap-2.5">
                {session && (
                  <ModelControl
                    sessionId={session.id}
                    modelId={session.modelId}
                    open={modelPickerOpen}
                    onOpenChange={setModelPickerOpen}
                    disabled={isSending}
                  />
                )}
                <SendButton
                  stopping={isSending}
                  disabled={!isSending && !canSend}
                  reason={isSending ? null : sendBlockReason}
                  onClick={handleSendClick}
                />
              </div>
            </div>
          </div>
        </div>

        <StashDialogs composerRef={composerRef} />
        <JumpSelect />
      </div>
    </footer>
  );
};

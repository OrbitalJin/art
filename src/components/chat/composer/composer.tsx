import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Brain, Cpu, Lock, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useHasKey,
  useKeysLoading,
  useSettingsStore,
} from "@/lib/store/use-settings-store";
import { memoryOn as memoryOnFor } from "@/lib/memory/mode";
import { useMemoryStore } from "@/lib/memory/store";
import { useChatInput } from "@/contexts/chat-context";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useSessionAttention } from "@/hooks/use-session-attention";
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
import { modelDisplayOf } from "@/lib/ai/model-display";
import { ModelPickerDialog } from "@/components/models/model-picker-dialog";
import { ModelGlyph } from "@/components/models/model-mark";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { formatToolName } from "@/components/chat/messages/tools/shared";
import { enabledToolCount } from "@/components/rail/tool-scope";
import { Attach } from "./attach";
import { StashSaveButton } from "./stash/stash-save-button";
import { StashDialogs } from "./stash/stash-dialogs";
import { KeyNotice } from "./key-notice";
import { useKeyNotice } from "./use-key-notice";
import { filesFromDataTransfer, useUpload } from "@/hooks/use-upload";
import { ComposerEditor, type ComposerHandle } from "./editor";
import type { SlashCommandId } from "./slash-commands";
import { ComposerAttachments } from "./attachments";
import { ComposerHints } from "./hints";
import { ReadoutButton } from "./readout-button";
import { SendButton } from "./send-button";

interface Props {
  composerRef: React.RefObject<ComposerHandle | null>;
  className?: string;
}

export const Composer: React.FC<Props> = ({ composerRef, className }) => {
  const { prompt, setPrompt, attachments, sendMessage } = useChatInput();
  const { ingest, remove, retry, ingestClipboardImage } = useUpload();
  const { abortStream, isSending, quick, toolCalls } = useChatStream();
  const navigate = useNavigate();
  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const setChatState = useUIStateStore((state) => state.setChatState);
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);
  const globalModelPicker = useSettingsStore(
    (state) => state.globalModelPicker,
  );
  const memoryMode = useSettingsStore((state) => state.memoryMode);
  const memoryCount = useMemoryStore((state) => state.items.length);
  const catalogModels = useModelCatalog();
  const setModel = useSessionIndex((state) => state.setModel);
  const hasKey = useHasKey("gateway");
  const hasUploadKey = useHasKey("uploads");
  const keysLoading = useKeysLoading();
  const keyNotice = useKeyNotice();
  const session = useSessionIndex((state) =>
    state.sessions.find((s) => s.id === state.activeId),
  );
  const waiting = useSessionAttention(session?.id);

  const [dragging, setDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const acts = session ? sessionActs(session) : false;
  const memoryOn = memoryOnFor(memoryMode, session?.memoryEnabled);
  const hasAttachments = attachments.length > 0;
  const hasText = Boolean(prompt.trim());
  const uploading = attachments.some((a) => a.status === "uploading");
  const failed = attachments.some((a) => a.status === "error");
  const attachmentsPending = uploading || failed;
  const canSend = hasKey && !attachmentsPending && (hasText || hasAttachments);
  const canAcceptFiles = hasUploadKey && !isSending;
  const showHint = prompt.length === 0;

  const model = session
    ? modelDisplayOf(session.modelId, catalogModels)
    : null;
  const toolCount = session ? enabledToolCount(session) : 0;
  const lastTool = toolCalls[toolCalls.length - 1];
  const showLive = Boolean(session) && !quick && (isSending || waiting);
  const finishedTools = toolCalls.filter(
    (call) => call.state === "result" || call.state === "error",
  ).length;
  const stepLabel = toolCalls.length
    ? `step ${Math.min(finishedTools + 1, toolCalls.length)} of ${toolCalls.length}`
    : null;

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
    setChatState({ railOpen: true, railPinned: false, railSection: section });
  };

  const handleSend = () => {
    if (!canSend || isSending) return;
    sendMessage(prompt, attachments);
  };

  const runSlashCommand = (id: SlashCommandId) => {
    switch (id) {
      case "new":
        navigate(`/session/${createSession()}`);
        break;
      case "note":
        navigate(
          `/journal/${createPage(useJournalIndex.getState().currentWorkspace, "Quick Thought")}`,
        );
        break;
      case "task":
        navigate("/tasks?create=true");
        break;
      case "settings":
        setSettingsDialogOpen(true);
        break;
      case "sidebar":
        setChatState({
          sidebarOpen: !useUIStateStore.getState().chatState.sidebarOpen,
        });
        break;
      case "archive":
        if (!session) break;
        useSessionIndex.getState().toggleArchived(session.id);
        toast.success(
          session.archived ? "Session restored." : "Session archived.",
        );
        break;
      case "pin":
        if (!session) break;
        useSessionIndex.getState().togglePinned(session.id);
        toast.success(
          session.pinned ? "Session unpinned." : "Session pinned.",
        );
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
            : toast.error("Failed to branch session."),
        );
        break;
      case "model":
        if (globalModelPicker) setPickerOpen(true);
        else openRail("model");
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
    // A closed desk, not a continuation of the transcript: bordered card, lifted
    // off the sheet, with the live bar and the field inside the same shell.
    "relative flex flex-col overflow-hidden rounded-md",
    "border border-border/70 bg-card",
    "shadow-sm shadow-black/10 transition-colors duration-200",
    "focus-within:border-border",
    dragging && "border-primary/40 bg-accent",
  );

  return (
    <footer className={cn("pb-2", className)}>
      <div className="mx-auto flex w-full max-w-3xl flex-col">
        {(!hasKey || !hasUploadKey) && !keysLoading && (
          <KeyNotice className="mb-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs">
            {keyNotice} to start chatting and attach files.
          </KeyNotice>
        )}

        <div
          className={dockClassName}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {showLive && (
            <div
              className={cn(
                "flex h-8 items-center gap-2 border-b border-border/60 px-4",
                waiting ? "bg-amber-500/[0.05]" : "bg-emerald-500/[0.04]",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  waiting
                    ? "bg-amber-500"
                    : "animate-pulse bg-emerald-500 motion-reduce:animate-none",
                )}
              />
              <span
                className={cn(
                  "shrink-0 text-2xs font-medium",
                  waiting
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400",
                )}
              >
                {waiting ? "Waiting for approval" : "Working"}
              </span>
              {!waiting && lastTool && (
                <span className="truncate font-mono text-2xs text-muted-foreground/60">
                  {stepLabel ? `${stepLabel} · ` : ""}
                  {formatToolName(lastTool.toolName)}
                </span>
              )}
              {!quick && (
                <button
                  type="button"
                  onClick={() => openRail(waiting ? null : "plan")}
                  className="ml-auto shrink-0 text-2xs font-medium text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {waiting ? "Review" : "Plan"}
                </button>
              )}
            </div>
          )}

          {hasAttachments && (
            <ComposerAttachments
              attachments={attachments}
              onRemove={remove}
              onRetry={retry}
            />
          )}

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

          <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-1">
            <div className="flex min-w-0 items-center gap-0.5">
              <Attach />
              {toolCount > 0 && (
                <>
                  <span
                    aria-hidden
                    className="mx-1 h-3 w-px shrink-0 bg-border/50"
                  />
                  <ReadoutButton
                    label="Tools in scope"
                    onClick={() => openRail("tools")}
                  >
                    <Wrench className="size-3 shrink-0 text-muted-foreground/50" />
                    <span className="tabular-nums">
                      {toolCount} {toolCount === 1 ? "tool" : "tools"}
                    </span>
                  </ReadoutButton>
                </>
              )}
              {memoryMode !== "off" && (
                <>
                  {toolCount > 0 && (
                    <span
                      aria-hidden
                      className="mx-1 h-3 w-px shrink-0 bg-border/50"
                    />
                  )}
                  <ReadoutButton
                    label="Memory"
                    onClick={() => navigate("/memory")}
                  >
                    {memoryOn ? (
                      <Brain className="size-3 shrink-0 text-muted-foreground/50" />
                    ) : (
                      <Lock className="size-3 shrink-0 text-muted-foreground/50" />
                    )}
                    <span className="tabular-nums">
                      {memoryOn ? `Memory on · ${memoryCount}` : "Memory off"}
                    </span>
                  </ReadoutButton>
                </>
              )}
              {hasText && <StashSaveButton />}
              <JumpSelect />
            </div>

            <div className="flex min-w-0 shrink items-center gap-1.5">
              <ReadoutButton
                label="Session model"
                onClick={() => {
                  if (globalModelPicker) {
                    if (!isSending) setPickerOpen(true);
                  } else {
                    openRail("model");
                  }
                }}
              >
                {globalModelPicker && model ? (
                  <ModelGlyph
                    provider={model.provider}
                    isPreset={model.isPreset}
                    className="size-[18px] text-muted-foreground/60"
                  />
                ) : (
                  <Cpu className="size-3 shrink-0 text-muted-foreground/50" />
                )}
                <span className="max-w-[30vw] truncate sm:max-w-[14rem]">
                  {model?.name ?? "Model"}
                </span>
              </ReadoutButton>
              <SendButton
                stopping={isSending}
                disabled={!isSending && !canSend}
                reason={isSending ? null : sendBlockReason}
                onClick={handleSendClick}
              />
            </div>
          </div>
        </div>

        <StashDialogs composerRef={composerRef} />
      </div>

      <ModelPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        value={session?.modelId ?? ""}
        onSelect={(id) => {
          if (session) setModel(session.id, id);
        }}
      />
    </footer>
  );
};

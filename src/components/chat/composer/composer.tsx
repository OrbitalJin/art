import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowUp,
  Cpu,
  File as FileIcon,
  FileText,
  RefreshCw,
  Square,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  useHasKey,
  useKeysLoading,
  useSettingsStore,
} from "@/lib/store/use-settings-store";
import { useChatInput } from "@/contexts/chat-context";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useSessionAttention } from "@/hooks/use-session-attention";
import { JumpSelect } from "./jump-select";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { sessionActs } from "@/lib/store/session/scope";
import { branchSession, createSession } from "@/lib/store/session/commands";
import { createPage } from "@/lib/store/journal/commands";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { modelById } from "@/lib/ai/models";
import { formatToolName } from "@/components/chat/messages/tools/shared";
import { enabledToolCount } from "@/components/rail/tool-scope";
import { attachmentTypeLabel, isPdfMedia } from "@/lib/utils/images";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment";
import { Attach } from "./attach";
import { StashSaveButton } from "./stash/stash-save-button";
import { StashDialogs } from "./stash/stash-dialogs";
import { KeyNotice } from "./key-notice";
import { useKeyNotice } from "./use-key-notice";
import { filesFromDataTransfer, useUpload } from "@/hooks/use-upload";
import { resolveAttachmentUrl } from "@/lib/upload/pocketbase";
import type { ChatAttachment } from "@/lib/store/session/types";
import { ComposerEditor, type ComposerHandle } from "./editor";
import type { SlashCommandId } from "./slash-commands";

interface Props {
  composerRef: React.RefObject<ComposerHandle | null>;
  className?: string;
}

const AttachmentTypeIcon: React.FC<{ mimeType: string }> = ({ mimeType }) => {
  if (isPdfMedia(mimeType)) return <FileText className="size-3.5" />;
  return <FileIcon className="size-3.5" />;
};

const ComposerAttachmentItem: React.FC<{
  attachment: ChatAttachment;
  onRemove: () => void;
  onRetry: () => void;
}> = ({ attachment, onRemove, onRetry }) => {
  const isImage = attachment.mimeType.startsWith("image/");
  const preview = attachment.localUrl ?? resolveAttachmentUrl(attachment.url);
  const state = attachment.status ?? "done";

  const description =
    attachment.status === "uploading"
      ? "Uploading…"
      : attachment.status === "error"
        ? "Upload failed"
        : attachmentTypeLabel(attachment.mimeType);

  return (
    <Attachment
      state={state}
      className="rounded-md"
      orientation="horizontal"
      size="xs"
    >
      <AttachmentMedia variant={isImage ? "image" : "icon"}>
        {isImage && preview ? (
          <img src={preview} alt={attachment.name} />
        ) : (
          <AttachmentTypeIcon mimeType={attachment.mimeType} />
        )}
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{attachment.name}</AttachmentTitle>
        <AttachmentDescription>{description}</AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions>
        {attachment.status === "error" && (
          <AttachmentAction onClick={onRetry} aria-label="Retry upload">
            <RefreshCw className="size-3" />
          </AttachmentAction>
        )}
        <AttachmentAction onClick={onRemove} aria-label="Remove attachment">
          <X className="size-3" />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  );
};

const ComposerAttachments: React.FC<{
  attachments: ChatAttachment[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}> = ({ attachments, onRemove, onRetry }) => (
  <AttachmentGroup className="gap-1 px-4 pt-3">
    {attachments.map((attachment) => (
      <ComposerAttachmentItem
        key={attachment.id}
        attachment={attachment}
        onRemove={() => onRemove(attachment.id)}
        onRetry={() => onRetry(attachment.id)}
      />
    ))}
  </AttachmentGroup>
);

const HintKey: React.FC<{ keys: string; label: string }> = ({
  keys,
  label,
}) => {
  const keysClassName = cn(
    "rounded-[3px] border border-border/60 px-1 py-px",
    "font-mono text-[9px] leading-[13px] text-muted-foreground/55",
  );

  return (
    <span className="flex items-center gap-1">
      <kbd className={keysClassName}>{keys}</kbd>
      <span>{label}</span>
    </span>
  );
};

/**
 * Sits on the same line as the placeholder, pinned to the right of the field,
 * so the empty composer still says what it can take without adding a row.
 */
const ComposerHints: React.FC = () => (
  <div
    aria-hidden
    className={cn(
      "pointer-events-none absolute right-4 top-[15px] hidden items-center gap-3 sm:flex",
      "text-[10px] leading-4 text-muted-foreground/45",
    )}
  >
    <HintKey keys="?" label="quick" />
    <HintKey keys="/" label="commands" />
    <HintKey keys="@" label="stash" />
    <HintKey keys="#" label="journal" />
  </div>
);

interface SendButtonProps {
  stopping: boolean;
  disabled: boolean;
  reason: string | null;
  onClick: () => void;
}

const SendButton: React.FC<SendButtonProps> = ({
  stopping,
  disabled,
  reason,
  onClick,
}) => {
  const buttonClassName = cn(
    "size-7 rounded-full shadow-sm transition-opacity duration-200",
    disabled && "opacity-40",
  );

  const button = (
    <Button
      type="button"
      size="icon"
      aria-label={stopping ? "Stop generating" : "Send message"}
      className={buttonClassName}
      onClick={onClick}
      disabled={disabled}
    >
      {stopping ? (
        <Square className="size-3.5 animate-pulse fill-current motion-reduce:animate-none" />
      ) : (
        <ArrowUp className="size-4" />
      )}
    </Button>
  );

  if (!reason) return button;

  // A disabled button swallows pointer events, so the tooltip hangs off a wrapper.
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        {button}
      </TooltipTrigger>
      <TooltipContent side="top">{reason}</TooltipContent>
    </Tooltip>
  );
};

const ReadoutButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  label: string;
}> = ({ onClick, children, label }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={cn(
      "inline-flex h-6 min-w-0 items-center gap-1 rounded-md px-1.5",
      "font-sans text-[11.5px] text-muted-foreground/80 outline-none",
      "transition-colors hover:bg-accent/40 hover:text-foreground",
      "focus-visible:ring-2 focus-visible:ring-ring/50",
    )}
  >
    {children}
  </button>
);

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
  const hasKey = useHasKey("gateway");
  const hasUploadKey = useHasKey("uploads");
  const keysLoading = useKeysLoading();
  const keyNotice = useKeyNotice();
  const session = useSessionIndex((state) =>
    state.sessions.find((s) => s.id === state.activeId),
  );
  const waiting = useSessionAttention(session?.id);

  const [dragging, setDragging] = useState(false);

  const acts = session ? sessionActs(session) : false;
  const hasAttachments = attachments.length > 0;
  const hasText = Boolean(prompt.trim());
  const uploading = attachments.some((a) => a.status === "uploading");
  const failed = attachments.some((a) => a.status === "error");
  const attachmentsPending = uploading || failed;
  const canSend = hasKey && !attachmentsPending && (hasText || hasAttachments);
  const canAcceptFiles = hasUploadKey && !isSending;
  const showHint = prompt.length === 0;

  const model = session ? modelById(session.modelId) : null;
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
      case "branch":
        if (!session) break;
        void branchSession(session.id).then((ok) =>
          ok
            ? toast.success("Session branched successfully.")
            : toast.error("Failed to branch session."),
        );
        break;
      case "model":
        openRail("model");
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
    "border border-border/70 bg-[color-mix(in_oklab,var(--card)_74%,var(--background))]",
    "shadow-sm shadow-black/10 transition-colors duration-200",
    "focus-within:border-border",
    dragging && "border-primary/40 bg-accent/10",
  );

  return (
    <footer className={cn("pb-2", className)}>
      <div className="mx-auto flex w-full max-w-3xl flex-col">
        {(!hasKey || !hasUploadKey) && !keysLoading && (
          <KeyNotice className="mb-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs">
            {keyNotice} to start chatting and attach files.
          </KeyNotice>
        )}

        {session?.legacyMedia && (
          <div className="mb-2 rounded-lg border border-border/60 bg-muted px-3 py-2 text-[11px] leading-snug text-muted-foreground">
            This session predates the attachment system — some media may be
            missing or broken.
          </div>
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
                  "shrink-0 text-[11px] font-medium",
                  waiting
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400",
                )}
              >
                {waiting ? "Waiting for approval" : "Working"}
              </span>
              {!waiting && lastTool && (
                <span className="truncate font-mono text-[10px] text-muted-foreground/60">
                  {stepLabel ? `${stepLabel} · ` : ""}
                  {formatToolName(lastTool.toolName)}
                </span>
              )}
              {!quick && (
                <button
                  type="button"
                  onClick={() => openRail(waiting ? null : "plan")}
                  className="ml-auto shrink-0 text-[11px] font-medium text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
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
                    className="mx-1 h-3 w-px shrink-0 bg-border/60"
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
              {hasText && <StashSaveButton />}
              <JumpSelect />
            </div>

            <div className="flex min-w-0 shrink items-center gap-1.5">
              <ReadoutButton
                label="Session model"
                onClick={() => openRail("model")}
              >
                <Cpu className="size-3 shrink-0 text-muted-foreground/50" />
                <span className="max-w-[30vw] truncate sm:max-w-[14rem]">
                  {model?.displayName ?? "Model"}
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
    </footer>
  );
};

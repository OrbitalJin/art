import React, { useCallback, useEffect, useRef, useState } from "react";
import { useCopy } from "@/hooks/use-copy";
import { Button } from "@/components/ui/button";
import {
  Check,
  Copy,
  Download,
  File as FileIcon,
  FileText,
  Hash,
  Undo2,
  GitBranch,
  Pencil,
  RefreshCcw,
} from "lucide-react";
import { Renderer } from "./renderer";
import type { ChatAttachment, Message } from "@/lib/store/session/types";
import { messageText } from "@/lib/store/session/types";
import type { JournalRef } from "@/lib/journal/ref";
import { useNavigate } from "react-router-dom";
import { attachmentTypeLabel, isPdfMedia } from "@/lib/utils/images";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { branchFromSession, revertMessage } from "@/lib/store/session/commands";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDate, formatMessageTime } from "@/lib/utils";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { toast } from "sonner";
import { useChatMessages } from "@/contexts/chat-context";
import { useChatStream } from "@/hooks/use-chat-stream";
import { resolveAttachmentUrl } from "@/lib/upload/pocketbase";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type MessageAttachment = NonNullable<Message["attachments"]>[number];

const isImageAttachment = (attachment: ChatAttachment): boolean =>
  attachment.mimeType.startsWith("image/");

const formatBytes = (bytes?: number): string => {
  if (bytes === undefined) return "";
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / Math.pow(1024, index);

  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const formatAttachment = (attachment: MessageAttachment): string => {
  const type = attachmentTypeLabel(attachment.mimeType);
  const size = formatBytes(attachment.size);
  return [type, size].filter(Boolean).join(" · ");
};

const Hint: React.FC<{ keys: string; label: string }> = ({ keys, label }) => (
  <span className="flex items-center gap-1.5">
    <kbd className="rounded-md border border-border/50 bg-muted/40 px-1.5 py-px font-mono text-[10px] text-muted-foreground/70">
      {keys}
    </kbd>
    <span>{label}</span>
  </span>
);

/* ------------------------------ Attachments ------------------------------ */

const ImageLightbox: React.FC<{
  attachment: MessageAttachment;
  children: React.ReactNode;
}> = ({ attachment, children }) => {
  const name = attachment.name ?? "image";
  const details = formatAttachment(attachment);

  return (
    <Dialog>
      <DialogTrigger render={children as React.ReactElement} />
      <DialogContent className="max-w-4xl overflow-hidden p-0 sm:rounded-2xl">
        <DialogHeader className="border-b px-6 py-4 pr-12 text-left">
          <DialogTitle className="truncate text-left">{name}</DialogTitle>
          <DialogDescription className="text-left">{details}</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[75vh] min-h-48 items-center justify-center bg-muted/20 p-4">
          <img
            className="max-h-[70vh] max-w-full rounded-lg object-contain"
            src={resolveAttachmentUrl(attachment.url)}
            alt={name}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

const HoverCaption: React.FC<{ name: string; details: string }> = ({
  name,
  details,
}) => (
  <div
    className={cn(
      "pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5",
      "bg-gradient-to-t from-black/60 via-black/25 to-transparent",
      "px-3 pt-8 pb-2.5 text-left text-white opacity-0",
      "transition-opacity duration-200 group-hover/att:opacity-100",
    )}
  >
    <span className="truncate text-xs font-medium">{name}</span>
    {details && <span className="text-[10px] text-white/70">{details}</span>}
  </div>
);

const SingleAttachment: React.FC<{ attachment: MessageAttachment }> = ({
  attachment,
}) => {
  const name = attachment.name ?? "image";
  const details = formatAttachment(attachment);

  return (
    <ImageLightbox attachment={attachment}>
      <button
        type="button"
        aria-label={`Open ${name}`}
        className={cn(
          "group/att relative block max-w-[min(85%,420px)] cursor-zoom-in",
          "overflow-hidden rounded-2xl bg-muted/40 ring-1 ring-border/50",
          "shadow-sm transition-all duration-200 hover:shadow-md",
          "hover:ring-border focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <img
          src={resolveAttachmentUrl(attachment.url)}
          alt={name}
          className={cn(
            "block max-h-[360px] min-h-24 w-full object-cover",
            "transition-transform duration-500 group-hover/att:scale-[1.02]",
          )}
        />
        <HoverCaption name={name} details={details} />
      </button>
    </ImageLightbox>
  );
};

const AttachmentThumb: React.FC<{ attachment: MessageAttachment }> = ({
  attachment,
}) => {
  const name = attachment.name ?? "image";
  const details = formatAttachment(attachment);

  return (
    <ImageLightbox attachment={attachment}>
      <button
        type="button"
        aria-label={`Open ${name}`}
        className={cn(
          "group/att relative block aspect-square cursor-zoom-in overflow-hidden",
          "rounded-xl bg-muted/40 ring-1 ring-border/50 transition-all",
          "duration-200 hover:ring-border focus-visible:ring-2",
          "focus-visible:ring-ring",
        )}
      >
        <img
          src={resolveAttachmentUrl(attachment.url)}
          alt={name}
          className="size-full object-cover transition-transform duration-500 group-hover/att:scale-105"
        />
        <HoverCaption name={name} details={details} />
      </button>
    </ImageLightbox>
  );
};

const ImageAttachments: React.FC<{ attachments: MessageAttachment[] }> = ({
  attachments,
}) => {
  if (attachments.length === 1) {
    return <SingleAttachment attachment={attachments[0]} />;
  }

  const twoCols = attachments.length === 2 || attachments.length === 4;

  return (
    <div
      className={cn(
        "grid w-full gap-1.5",
        twoCols ? "max-w-[320px] grid-cols-2" : "max-w-[420px] grid-cols-3",
      )}
    >
      {attachments.map((attachment) => (
        <AttachmentThumb key={attachment.id} attachment={attachment} />
      ))}
    </div>
  );
};

const FileCard: React.FC<{ attachment: MessageAttachment }> = ({
  attachment,
}) => {
  const details = formatAttachment(attachment);

  return (
    <button
      type="button"
      onClick={() => void openUrl(resolveAttachmentUrl(attachment.url))}
      aria-label={`Open ${attachment.name}`}
      className={cn(
        "group/file flex w-full items-center gap-3 rounded-xl border border-border/50",
        "bg-card/50 px-3 py-2.5 text-left transition-colors duration-150",
        "hover:border-border hover:bg-muted/40 focus-visible:ring-2",
        "focus-visible:ring-ring",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-muted-foreground">
        {isPdfMedia(attachment.mimeType) ? (
          <FileText className="size-4" />
        ) : (
          <FileIcon className="size-4" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium text-foreground/90">
          {attachment.name}
        </span>
        {details && (
          <span className="text-[11px] text-muted-foreground">{details}</span>
        )}
      </span>
      <Download className="size-4 shrink-0 text-muted-foreground/60 transition-colors group-hover/file:text-foreground" />
    </button>
  );
};

const MessageAttachments: React.FC<{ attachments: MessageAttachment[] }> = ({
  attachments,
}) => {
  if (attachments.length === 0) return null;

  const images = attachments.filter(isImageAttachment);
  const files = attachments.filter(
    (attachment) => !isImageAttachment(attachment),
  );

  return (
    <div className="flex w-full flex-col items-end gap-1.5">
      {images.length > 0 && <ImageAttachments attachments={images} />}
      {files.length > 0 && (
        <div className="flex w-full max-w-[420px] flex-col gap-1.5">
          {files.map((attachment) => (
            <FileCard key={attachment.id} attachment={attachment} />
          ))}
        </div>
      )}
    </div>
  );
};

/* ------------------------------ Journal refs ------------------------------ */

const MessageRefs: React.FC<{ refs: JournalRef[] }> = ({ refs }) => {
  const navigate = useNavigate();
  if (refs.length === 0) return null;

  return (
    <div className="flex w-full flex-wrap justify-end gap-1.5">
      {refs.map((ref) => (
        <button
          key={ref.id}
          type="button"
          onClick={() => navigate(`/journal/${ref.id}`)}
          title={ref.title}
          className={cn(
            "inline-flex max-w-[280px] items-center gap-1 rounded-md border px-2 py-1 text-xs",
            "border-primary/40 bg-primary/10 text-primary transition-colors",
            "hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <Hash className="size-3 shrink-0" />
          <span className="truncate">{ref.title}</span>
        </button>
      ))}
    </div>
  );
};

/* -------------------------------- Edit box -------------------------------- */

const EditBox: React.FC<{
  draft: string;
  enterKeySends: boolean;
  textAreaRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onCancel: () => void;
  onSave: () => void;
}> = ({
  draft,
  enterKeySends,
  textAreaRef,
  onChange,
  onKeyDown,
  onCancel,
  onSave,
}) => {
  const containerClasses = cn(
    "flex flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/60",
    "shadow-sm transition-all duration-200 hover:border-border",
    "focus-within:border-ring/40 focus-within:ring-4 focus-within:ring-ring/10",
  );

  const textareaClasses = cn(
    "max-h-[250px] min-h-[80px] resize-none border-0 bg-transparent! shadow-none lg:max-h-[400px]",
    "px-4 pt-3.5 pb-1 text-[15px] leading-relaxed text-foreground/90",
    "placeholder:text-muted-foreground/50 focus-visible:ring-0",
  );

  const handleFocus = (event: React.FocusEvent<HTMLTextAreaElement>) => {
    const end = event.currentTarget.value.length;
    event.currentTarget.setSelectionRange(end, end);
  };

  return (
    <div className="w-full max-w-2xl">
      <div className={containerClasses}>
        <Textarea
          autoFocus
          ref={textAreaRef}
          value={draft}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Edit message…"
          className={textareaClasses}
          onKeyDown={onKeyDown}
          onFocus={handleFocus}
        />

        <div className="flex items-center justify-between gap-3 px-3 pt-1 pb-2.5">
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground/60">
            <Hint keys="Esc" label="cancel" />
            <Hint
              keys={enterKeySends ? "Enter" : "Shift + Enter"}
              label="save"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="h-7 rounded-lg text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSave}
              disabled={!draft.trim()}
              className="h-7 rounded-lg text-xs"
            >
              Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------ User message ------------------------------ */

export const UserMessage: React.FC<Message> = (message) => {
  const content = messageText(message);
  const attachments = message.attachments ?? [];

  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const { editMessage } = useChatMessages();
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<string>(content);
  const [prevText, setPrevText] = useState<string>(content);

  if (content !== prevText) {
    setPrevText(content);
    if (!isEditing) {
      setDraft(content);
    }
  }

  const handleCancelEdit = () => {
    setDraft(content);
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    const trimmed = draft.trim();

    if (!trimmed || trimmed === content) {
      setIsEditing(false);
      return;
    }

    editMessage(message.id, trimmed);
    setIsEditing(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;

    if (
      event.key === "Enter" &&
      (enterKeySends ? !event.shiftKey : event.shiftKey)
    ) {
      event.preventDefault();
      handleSaveEdit();
    }

    if (event.key === "Escape") {
      event.preventDefault();
      handleCancelEdit();
    }
  };

  useEffect(() => {
    const textarea = textAreaRef.current;
    if (textarea && isEditing) {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [draft, isEditing]);

  return (
    <div className="group flex w-full flex-col items-end gap-1.5 animate-in fade-in duration-100 select-auto">
      {isEditing ? (
        <EditBox
          draft={draft}
          enterKeySends={enterKeySends}
          textAreaRef={textAreaRef}
          onChange={setDraft}
          onKeyDown={handleKeyDown}
          onCancel={handleCancelEdit}
          onSave={handleSaveEdit}
        />
      ) : (
        <>
          <MessageAttachments attachments={attachments} />
          <MessageRefs refs={message.refs ?? []} />

          {content && (
            <div
              className={cn(
                "max-w-[85%] min-w-0 rounded-2xl rounded-tr-md px-4 py-2.5",
                "bg-card/50 text-[15px] leading-relaxed text-foreground/90",
                "border border-border/40",
              )}
            >
              <Renderer content={content} />
            </div>
          )}
        </>
      )}

      <MessageFooter
        content={content}
        messageId={message.id}
        createdAt={message.createdAt}
        setDraft={setDraft}
        setIsEditing={setIsEditing}
      />
    </div>
  );
};

/* --------------------------------- Footer --------------------------------- */

const FooterAction: React.FC<{
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, disabled, onClick, children }) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
          className="size-7 text-muted-foreground/70 hover:bg-muted/60 hover:text-foreground"
        />
      }
    >
      {children}
    </TooltipTrigger>
    <TooltipContent side="bottom">{label}</TooltipContent>
  </Tooltip>
);

const RevertAction: React.FC<{
  disabled: boolean;
  onConfirm: () => void;
}> = ({ disabled, onConfirm }) => (
  <AlertDialog>
    <Tooltip>
      <TooltipTrigger
        render={
          <AlertDialogTrigger
            render={
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Revert to here"
                disabled={disabled}
                className="size-7 text-muted-foreground/70 hover:bg-destructive/10 hover:text-destructive"
              />
            }
          />
        }
      >
        <Undo2 className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Revert: remove this and everything after it
      </TooltipContent>
    </Tooltip>

    <AlertDialogContent size="sm">
      <AlertDialogHeader>
        <AlertDialogTitle>Revert to here?</AlertDialogTitle>
        <AlertDialogDescription>
          This message and everything after it will be removed. This can't be
          undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onConfirm}>
          Revert
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

interface FooterProps {
  messageId: string;
  content: string;
  createdAt?: number;
  setDraft: (draft: string) => void;
  setIsEditing: (editing: boolean) => void;
}

const MessageFooter: React.FC<FooterProps> = ({
  content,
  messageId,
  createdAt,
  setDraft,
  setIsEditing,
}) => {
  const activeId = useSessionIndex((state) => state.activeId);

  const { isSending: disabled } = useChatStream();
  const { editMessage } = useChatMessages();
  const { copied, copy } = useCopy(content);

  const handleRevert = async () => {
    if (!activeId) return;

    const success = await revertMessage(activeId, messageId);
    if (success) {
      toast.success("Message reverted successfully");
    }
  };

  const handleBranch = async () => {
    if (!activeId || disabled) return;

    const success = await branchFromSession(activeId, messageId, false);
    if (success) {
      toast.info("Session branched successfully");
    } else {
      toast.error("Failed to branch: Session not found");
    }
  };

  const handleStartEdit = () => {
    if (disabled) return;
    setDraft(content);
    setIsEditing(true);
  };

  const handleRetry = useCallback(() => {
    editMessage(messageId, content);
  }, [content, editMessage, messageId]);

  return (
    <div
      className={cn(
        "flex items-center opacity-0 transition-opacity duration-150",
        "group-hover:opacity-100 focus-within:opacity-100",
      )}
    >
      {createdAt !== undefined && (
        <time
          dateTime={new Date(createdAt).toISOString()}
          title={formatDate(createdAt)}
          className="ml-1 text-xs tabular-nums text-muted-foreground/60 select-none"
        >
          {formatMessageTime(createdAt)}
        </time>
      )}
      <RevertAction disabled={disabled} onConfirm={handleRevert} />

      <FooterAction label="Retry" disabled={disabled} onClick={handleRetry}>
        <RefreshCcw className="size-3.5" />
      </FooterAction>

      <FooterAction
        label="Branch off"
        disabled={disabled}
        onClick={handleBranch}
      >
        <GitBranch className="size-3.5" />
      </FooterAction>

      <FooterAction label="Edit" disabled={disabled} onClick={handleStartEdit}>
        <Pencil className="size-3.5" />
      </FooterAction>

      <FooterAction label={copied ? "Copied" : "Copy"} onClick={copy}>
        {copied ? (
          <Check className="size-3.5 text-emerald-500" />
        ) : (
          <Copy className="size-3.5" />
        )}
      </FooterAction>
    </div>
  );
};

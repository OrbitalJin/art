import React from "react";
import { Download, File as FileIcon, FileText } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { attachmentTypeLabel, isPdfMedia } from "@/lib/utils/images";
import { resolveAttachmentUrl } from "@/lib/upload/pocketbase";
import type { ChatAttachment, Message } from "@/lib/store/session/types";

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

export const MessageAttachments: React.FC<{
  attachments: MessageAttachment[];
}> = ({ attachments }) => {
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

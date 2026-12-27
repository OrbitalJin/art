import { File as FileIcon, FileText, RefreshCw, X } from "lucide-react";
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
import { attachmentTypeLabel, isPdfMedia } from "@/lib/utils/images";
import { resolveAttachmentUrl } from "@/lib/upload/pocketbase";
import type { ChatAttachment } from "@/lib/store/session/types";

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
      className="rounded-md bg-card has-[>a,>button]:hover:bg-muted"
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

export const ComposerAttachments: React.FC<{
  attachments: ChatAttachment[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}> = ({ attachments, onRemove, onRetry }) => (
  <AttachmentGroup className="gap-1 pb-2">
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

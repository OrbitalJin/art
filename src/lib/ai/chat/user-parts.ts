import type { ChatAttachment } from "@/lib/store/session/types";
import { resolveAttachmentUrl } from "@/lib/upload/url";
import type { ChatUIMessage } from "./message-adapter";

/** One user message's model-facing parts: text plus any attachments. */
export const userParts = (
  text: string,
  attachments?: ChatAttachment[],
): ChatUIMessage["parts"] => [
  { type: "text", text, state: "done" },
  ...(attachments ?? []).map((attachment) => ({
    type: "file" as const,
    mediaType: attachment.mimeType,
    url: resolveAttachmentUrl(attachment.url),
    ...(attachment.mimeType.startsWith("image/")
      ? {}
      : { filename: attachment.name }),
  })),
];

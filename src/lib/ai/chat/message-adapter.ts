import type { InferUITools, UIDataTypes, UIMessage } from "ai";
import type { ModelId } from "@/lib/ai/models";
import { canonicalToolName } from "@/lib/ai/tools/names";
import type { JournalRef } from "@/lib/journal/ref";
import { resolveAttachmentUrl } from "@/lib/upload/url";
import type { ChatTools } from "./chat-tools";
import type {
  ChatAttachment,
  Message,
  MessagePart,
  MessageStatus,
  ToolApproval,
  ToolCallBlock,
} from "@/lib/store/session/types";
import { messageText } from "@/lib/store/session/types";

/** Metadata the SDK persists alongside a UI message. */
export interface ChatMetadata {
  createdAt?: number;
  modelId?: ModelId;
  status?: MessageStatus;
  usage?: { input: number; output: number };
  /** The transcript copy when the model-facing text was augmented. */
  displayText?: string;
  /** Quick-answer mode of the turn this message started. */
  quick?: boolean;
  /** Journal entries the user referenced when sending this message. */
  refs?: JournalRef[];
  /** The rich attachment records; file parts carry the model-facing URLs. */
  attachments?: ChatAttachment[];
}

export type ChatUIMessage = UIMessage<
  ChatMetadata,
  UIDataTypes,
  InferUITools<ChatTools>
>;

type AnyPart = ChatUIMessage["parts"][number];

/** The tool name behind a static (`tool-<name>`) or dynamic UI tool part. */
export const toolNameOfPart = (part: AnyPart): string | null => {
  if (part.type === "dynamic-tool") return part.toolName;
  if (part.type.startsWith("tool-")) return part.type.slice("tool-".length);
  return null;
};

const isToolPart = (part: AnyPart): boolean =>
  toolNameOfPart(part) !== null;

interface ToolPartShape {
  toolCallId: string;
  state: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
  approval?: {
    id: string;
    approved?: boolean;
    reason?: string;
    requestReason?: string;
    isAutomatic?: boolean;
  };
}

const approvalOf = (part: ToolPartShape): ToolApproval | undefined => {
  if (!part.approval?.id || part.approval.isAutomatic) return undefined;

  const status =
    part.state === "approval-requested"
      ? "pending"
      : part.state === "output-denied" || part.approval.approved === false
        ? "rejected"
        : "approved";

  return {
    id: part.approval.id,
    status,
    reason: part.approval.reason ?? part.approval.requestReason,
  };
};

/**
 * One SDK tool part to the block the renderer already understands. Approval
 * states carry the request so the card can act without a side store.
 */
export const toolBlockOfPart = (part: AnyPart): ToolCallBlock | null => {
  if (!isToolPart(part)) return null;
  const toolName = canonicalToolName(toolNameOfPart(part)!);
  const p = part as unknown as ToolPartShape;
  const approval = approvalOf(p);
  const base = {
    id: p.toolCallId,
    toolName,
    input: p.input,
    ...(approval ? { approval } : {}),
  };

  switch (p.state) {
    case "output-available":
      return { ...base, state: "result", output: p.output };
    case "output-error":
      return {
        ...base,
        state: "error",
        output: p.errorText ?? "Tool call failed",
      };
    case "output-denied":
      return { ...base, state: "error", output: "Tool call denied" };
    default:
      return { ...base, state: "executing" };
  }
};

/** A message's prose: its text parts, concatenated in order. */
export const textOf = (message: ChatUIMessage): string =>
  message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("");

/** The tool-call view blocks a message carries, in part order. */
export const blocksOf = (message: ChatUIMessage): ToolCallBlock[] =>
  message.parts
    .map((part) => toolBlockOfPart(part))
    .filter((block): block is ToolCallBlock => block !== null);

/** Token usage recorded on the message; zeroes when it carries none. */
export const usageOf = (
  message: ChatUIMessage,
): { input: number; output: number } =>
  message.metadata?.usage ?? { input: 0, output: 0 };

export const statusOf = (message: ChatUIMessage): MessageStatus | undefined =>
  message.metadata?.status;

export const createdAtOf = (message: ChatUIMessage): number | undefined =>
  message.metadata?.createdAt;

export const modelIdOf = (message: ChatUIMessage): ModelId | undefined =>
  message.metadata?.modelId;

interface LegacyAttachment extends ChatAttachment {
  /** Pre-remote-upload sessions embedded the bytes inline. */
  base64?: string;
}

/** A URL the renderer and provider can use, including old inline images. */
const attachmentUrl = (attachment: ChatAttachment): string => {
  if (attachment.url) return attachment.url;
  const base64 = (attachment as LegacyAttachment).base64;
  return base64 ? `data:${attachment.mimeType};base64,${base64}` : "";
};

const fileParts = (attachments?: ChatAttachment[]): AnyPart[] =>
  (attachments ?? []).flatMap((attachment) => {
    const url = attachmentUrl(attachment);
    if (!url) return [];
    // Inline data is represented once, as the file part; keep its filename so
    // the renderer can rebuild the attachment without duplicating the bytes.
    const inline = url.startsWith("data:");
    return [
      {
        type: "file" as const,
        mediaType: attachment.mimeType,
        url: resolveAttachmentUrl(url),
        ...(attachment.mimeType.startsWith("image/") && !inline
          ? {}
          : { filename: attachment.name }),
      },
    ];
  });

/** Only the durable fields belong in a session file. */
const persistedAttachments = (
  attachments?: ChatAttachment[],
): ChatAttachment[] | undefined => {
  const persisted = (attachments ?? []).flatMap((attachment) => {
    const url = attachmentUrl(attachment);
    // Inline bytes live in the file part, not twice in metadata.
    if (!url || url.startsWith("data:")) return [];
    return [
      {
        id: attachment.id,
        name: attachment.name,
        mimeType: attachment.mimeType,
        size: attachment.size,
        url,
      },
    ];
  });
  return persisted.length ? persisted : undefined;
};

const toolPart = (part: Extract<MessagePart, { type: "tool-call" }>): AnyPart => {
  const type = `tool-${canonicalToolName(part.toolName)}` as const;
  const base = { type, toolCallId: part.id, input: part.input };
  const approval = part.approval;

  // Native approval states are part of the persisted message, so the card can
  // be rebuilt after a reload without a side store.
  if (approval?.status === "pending") {
    return {
      ...base,
      state: "approval-requested",
      approval: { id: approval.id },
    } as AnyPart;
  }
  if (approval?.status === "rejected") {
    return {
      ...base,
      state: "output-denied",
      approval: { id: approval.id, approved: false },
    } as AnyPart;
  }

  const approved = approval
    ? { approval: { id: approval.id, approved: true } }
    : {};

  if (part.state === "result") {
    // Older sessions stored a finished call before every tool had an output;
    // the SDK's output-available part still needs a defined value.
    const output = part.output ?? null;
    return { ...base, state: "output-available", output, ...approved } as AnyPart;
  }
  if (part.state === "error") {
    const errorText =
      typeof part.output === "string"
        ? part.output
        : part.output === undefined
          ? "Tool call failed"
          : JSON.stringify(part.output);
    return { ...base, state: "output-error", errorText, ...approved } as AnyPart;
  }
  if (approval) {
    return { ...base, state: "approval-responded", ...approved } as AnyPart;
  }
  return { ...base, state: "input-available" } as AnyPart;
};

/**
 * The old persisted message to the SDK's UI message. `text` overrides the
 * display text for the model-facing copy (journal context is appended there).
 */
export const legacyToUI = (
  message: Message,
  options: { text?: string; keepPartialTools?: boolean } = {},
): ChatUIMessage => {
  const parts: AnyPart[] = [];

  // Older sessions stored reasoning beside the parts; newer ones use a part.
  if (
    message.reasoning?.trim() &&
    !message.parts.some((part) => part.type === "reasoning")
  ) {
    parts.push({ type: "reasoning", text: message.reasoning, state: "done" });
  }

  for (const part of message.parts) {
    if (part.type === "text") {
      if (part.text) parts.push({ type: "text", text: part.text, state: "done" });
      continue;
    }
    if (part.type === "reasoning") {
      if (part.text) {
        parts.push({ type: "reasoning", text: part.text, state: "done" });
      }
      continue;
    }
    // A tool call with no result is a stuck partial from an interrupted turn,
    // unless it is waiting on a native approval. The render bridge keeps them
    // so a call still in flight shows while it runs.
    if (
      !options.keepPartialTools &&
      part.state === "executing" &&
      part.approval?.status !== "pending"
    ) {
      continue;
    }
    parts.push(toolPart(part));
  }

  // Very old exports kept tool calls beside the parts; only use them when the
  // message has no tool part of its own.
  if (
    !message.parts.some((part) => part.type === "tool-call") &&
    message.toolCalls?.length
  ) {
    for (const call of message.toolCalls) {
      if (call.state === "executing" && !options.keepPartialTools) continue;
      parts.push(toolPart({ type: "tool-call", ...call }));
    }
  }

  if (message.role === "user" && options.text !== undefined) {
    const index = parts.findIndex((part) => part.type === "text");
    const textPart = { type: "text" as const, text: options.text, state: "done" as const };
    if (index >= 0) parts[index] = textPart;
    else parts.unshift(textPart);
  }

  if (message.role === "user") parts.push(...fileParts(message.attachments));

  // A persisted in-flight status came from a turn that was cut off. Never let
  // it look like the message is still streaming after a reload.
  const status =
    message.status === "streaming" || message.status === "thinking"
      ? "complete"
      : message.status;

  return {
    id: message.id,
    role: message.role,
    parts,
    metadata: {
      createdAt: message.createdAt,
      modelId: message.modelId,
      status,
      usage: message.tokenUsage,
      ...(message.role === "user"
        ? {
            displayText: messageText(message),
            refs: message.refs,
            attachments: persistedAttachments(message.attachments),
          }
        : {}),
    },
  };
};

export interface UIToLegacyOptions {
  /** The persisted message with the same id, for attachments and refs. */
  fallback?: Message;
  /** Live turn status, overriding persisted metadata for the last message. */
  status?: MessageStatus;
  modelId?: ModelId;
  now?: number;
}

const partsOf = (message: ChatUIMessage): MessagePart[] => {
  const parts: MessagePart[] = [];
  for (const part of message.parts) {
    if (part.type === "text") {
      if (part.text) parts.push({ type: "text", text: part.text });
      continue;
    }
    if (part.type === "reasoning") {
      if (part.text) parts.push({ type: "reasoning", text: part.text });
      continue;
    }
    const block = toolBlockOfPart(part);
    if (block) parts.push({ type: "tool-call", ...block });
  }
  return parts;
};

export interface PendingApprovalRequest {
  toolCallId: string;
  approvalId: string;
  toolName: string;
  input: unknown;
}

/** The manual approvals a message is waiting on. */
export const approvalRequestsOf = (
  message: ChatUIMessage,
): PendingApprovalRequest[] => {
  const requests: PendingApprovalRequest[] = [];

  for (const part of message.parts) {
    const toolName = toolNameOfPart(part);
    if (!toolName) continue;
    const p = part as unknown as ToolPartShape;
    if (p.state !== "approval-requested" || !p.approval?.id) continue;
    if (p.approval.isAutomatic) continue;
    requests.push({
      toolCallId: p.toolCallId,
      approvalId: p.approval.id,
      toolName: canonicalToolName(toolName),
      input: p.input,
    });
  }

  return requests;
};

export const hasPendingApproval = (message: ChatUIMessage): boolean =>
  approvalRequestsOf(message).length > 0;

const KEPT_TOOL_STATES = new Set([  "output-available",
  "output-error",
  "output-denied",
  // A pending approval is a resting state, not debris: it must survive reload.
  "approval-requested",
]);

/**
 * Drop tool parts that never reached a result or a pending approval. They are
 * the debris of an interrupted turn and must not be replayed to the model.
 * `approval-responded` is dropped because the continuation that would consume
 * it is gone after a reload.
 */
export const sanitizeUIMessage = (
  message: ChatUIMessage,
): ChatUIMessage => {
  const parts = message.parts.filter((part) => {
    if (toolNameOfPart(part) === null) return true;
    const state = (part as unknown as ToolPartShape).state;
    return KEPT_TOOL_STATES.has(state);
  });
  const staleStatus =
    message.metadata?.status === "streaming" ||
    message.metadata?.status === "thinking";

  if (!staleStatus && parts.length === message.parts.length) return message;

  return {
    ...message,
    parts,
    ...(staleStatus
      ? { metadata: { ...message.metadata, status: "complete" as const } }
      : {}),
  };
};

export const attachmentsOf = (
  message: ChatUIMessage,
): ChatAttachment[] | undefined => {
  if (message.metadata?.attachments?.length) {
    return message.metadata.attachments;
  }

  const files = message.parts.filter((part) => part.type === "file") as Array<{
    url: string;
    mediaType: string;
    filename?: string;
  }>;
  if (files.length === 0) return undefined;

  return files.map((file, index) => ({
    id: `${message.id}-file-${index}`,
    name: file.filename ?? "attachment",
    mimeType: file.mediaType,
    size: 0,
    url: file.url,
  }));
};

/** The SDK's UI message to the renderer's persisted message shape. */
export const uiToLegacy = (
  message: ChatUIMessage,
  options: UIToLegacyOptions = {},
): Message => {
  const parts = partsOf(message);
  const role = message.role === "system" ? "assistant" : message.role;

  // The model-facing text may carry journal context; show the transcript copy.
  const displayText = message.metadata?.displayText;
  if (role === "user" && displayText !== undefined) {
    const index = parts.findIndex((part) => part.type === "text");
    const textPart = { type: "text" as const, text: displayText };
    if (index >= 0) parts[index] = textPart;
    else parts.unshift(textPart);
  }

  return {
    id: message.id,
    role,
    parts:
      parts.length > 0
        ? parts
        : role === "assistant" && options.status === "streaming"
          ? []
          : [{ type: "text", text: " " }],
    status: options.status ?? message.metadata?.status,
    modelId: message.metadata?.modelId ?? options.modelId,
    tokenUsage: message.metadata?.usage ?? { input: 0, output: 0 },
    createdAt: message.metadata?.createdAt ?? options.now ?? Date.now(),
    attachments: options.fallback?.attachments ?? attachmentsOf(message),
    refs: options.fallback?.refs ?? message.metadata?.refs,
  };
};

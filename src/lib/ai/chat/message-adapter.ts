import type { UIMessage } from "ai";
import type { ModelId } from "@/lib/ai/models";
import { canonicalToolName } from "@/lib/ai/tools/names";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import type { JournalRef } from "@/lib/journal/ref";
import { resolveAttachmentUrl } from "@/lib/upload/url";
import type {
  ChatAttachment,
  Message,
  MessagePart,
  MessageStatus,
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
  /** Journal entries the user referenced when sending this message. */
  refs?: JournalRef[];
  /** The rich attachment records; file parts carry the model-facing URLs. */
  attachments?: ChatAttachment[];
}

export type ChatUIMessage = UIMessage<ChatMetadata>;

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
}

/**
 * One SDK tool part to the block the renderer already understands. Approval
 * states stay "executing"; the approval card reads the pending request itself.
 */
export const toolBlockOfPart = (part: AnyPart): ToolCallBlock | null => {
  if (!isToolPart(part)) return null;
  const toolName = canonicalToolName(toolNameOfPart(part)!);
  const p = part as unknown as ToolPartShape;

  switch (p.state) {
    case "output-available":
      return {
        id: p.toolCallId,
        toolName,
        input: p.input,
        state: "result",
        output: p.output,
      };
    case "output-error":
      return {
        id: p.toolCallId,
        toolName,
        input: p.input,
        state: "error",
        output: p.errorText ?? "Tool call failed",
      };
    case "output-denied":
      return {
        id: p.toolCallId,
        toolName,
        input: p.input,
        state: "error",
        output: "Tool call denied",
      };
    default: {
      // A signal tool (done) has no execute, so the SDK leaves it at
      // input-available; the old accumulator treated it as finished.
      const state =
        toolName === DONE_TOOL_NAME && p.state === "input-available"
          ? "result"
          : "executing";
      return { id: p.toolCallId, toolName, input: p.input, state };
    }
  }
};

const fileParts = (attachments?: ChatAttachment[]): AnyPart[] =>
  (attachments ?? []).map((attachment) => ({
    type: "file" as const,
    mediaType: attachment.mimeType,
    url: resolveAttachmentUrl(attachment.url),
    ...(attachment.mimeType.startsWith("image/")
      ? {}
      : { filename: attachment.name }),
  }));

/** Only the durable fields belong in a session file. */
const persistedAttachments = (
  attachments?: ChatAttachment[],
): ChatAttachment[] | undefined =>
  attachments?.map((attachment) => ({
    id: attachment.id,
    name: attachment.name,
    mimeType: attachment.mimeType,
    size: attachment.size,
    url: attachment.url,
  }));

const toolPart = (part: Extract<MessagePart, { type: "tool-call" }>): AnyPart => {
  const type = `tool-${canonicalToolName(part.toolName)}` as const;
  const base = { type, toolCallId: part.id, input: part.input };
  if (part.state === "result") {
    // A signal tool has no result, but the model history needs one.
    const output = part.toolName === DONE_TOOL_NAME ? null : part.output;
    return { ...base, state: "output-available", output } as AnyPart;
  }
  if (part.state === "error") {
    const errorText =
      typeof part.output === "string"
        ? part.output
        : part.output === undefined
          ? "Tool call failed"
          : JSON.stringify(part.output);
    return { ...base, state: "output-error", errorText } as AnyPart;
  }
  return { ...base, state: "input-available" } as AnyPart;
};

/**
 * The old persisted message to the SDK's UI message. `text` overrides the
 * display text for the model-facing copy (journal context is appended there).
 */
export const legacyToUI = (
  message: Message,
  options: { text?: string } = {},
): ChatUIMessage => {
  const parts: AnyPart[] = [];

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
    // A tool call with no result is a stuck partial from an interrupted turn.
    if (part.state === "executing") continue;
    parts.push(toolPart(part));
  }

  if (message.role === "user" && options.text !== undefined) {
    const index = parts.findIndex((part) => part.type === "text");
    const textPart = { type: "text" as const, text: options.text, state: "done" as const };
    if (index >= 0) parts[index] = textPart;
    else parts.unshift(textPart);
  }

  if (message.role === "user") parts.push(...fileParts(message.attachments));

  return {
    id: message.id,
    role: message.role,
    parts,
    metadata: {
      createdAt: message.createdAt,
      modelId: message.modelId,
      status: message.status,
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

const TERMINAL_TOOL_STATES = new Set([
  "output-available",
  "output-error",
  "output-denied",
]);

/**
 * Drop tool parts that never reached a result. They are the debris of an
 * interrupted turn and must not be replayed to the model or shown as stuck.
 */
export const sanitizeUIMessage = (
  message: ChatUIMessage,
): ChatUIMessage => {
  const parts = message.parts.filter((part) => {
    if (toolNameOfPart(part) === null) return true;
    const state = (part as unknown as ToolPartShape).state;
    return TERMINAL_TOOL_STATES.has(state);
  });
  return parts.length === message.parts.length ? message : { ...message, parts };
};

const attachmentsOf = (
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

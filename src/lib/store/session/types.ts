import type { ModelId } from "@/lib/ai/models";
import type { PersonaId } from "@/lib/ai/prompts/personas";
import type { FsRoot } from "@/lib/fs";
import type { JournalRef } from "@/lib/journal/ref";
import type { ToolGroupKey } from "@/lib/ai/tool-groups";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";

export type AccessMode = "readonly" | "confirm" | "autonomous";

export interface AccessModeTone {
  text: string;
  fill: string;
  ring: string;
  dot: string;
}

export const ACCESS_MODE_TONES: Record<AccessMode, AccessModeTone> = {
  readonly: {
    text: "text-emerald-600 dark:text-emerald-400",
    fill: "bg-emerald-500/10",
    ring: "ring-emerald-500/30",
    dot: "border-emerald-500 bg-emerald-500",
  },
  confirm: {
    text: "text-amber-600 dark:text-amber-400",
    fill: "bg-amber-500/10",
    ring: "ring-amber-500/30",
    dot: "border-amber-500 bg-amber-500",
  },
  autonomous: {
    text: "text-red-600 dark:text-red-400",
    fill: "bg-red-500/10",
    ring: "ring-red-500/30",
    dot: "border-red-500 bg-red-500",
  },
};

export const accessModeLabel = (mode: AccessMode): string =>
  mode === "readonly"
    ? "Read only"
    : mode === "autonomous"
      ? "Autonomous"
      : "Ask to write";

/** The access rule in one clause, for scope markers and approval footers. */
export const accessModeRule = (mode: AccessMode): string =>
  mode === "readonly"
    ? "reads only"
    : mode === "autonomous"
      ? "writes run freely"
      : "writes ask first";

export type SessionGroups = Partial<Record<ToolGroupKey, boolean>>;

export type MessageStatus =
  "thinking" | "streaming" | "complete" | "aborted" | "error";

export interface ToolApproval {
  /** The SDK approval id, passed to `addToolApprovalResponse`. */
  id: string;
  status: "pending" | "approved" | "rejected";
  reason?: string;
}

export interface ToolCallBlock {
  id: string;
  toolName: string;
  input: unknown;
  state: "executing" | "result" | "error";
  output?: unknown;
  /** Present when the call went through a native approval. */
  approval?: ToolApproval;
}

export interface TextPart {
  type: "text";
  text: string;
}

export interface ReasoningPart {
  type: "reasoning";
  text: string;
}

export interface ToolCallPart extends ToolCallBlock {
  type: "tool-call";
}

export type MessagePart = TextPart | ToolCallPart | ReasoningPart;

export interface MessageAttachment {
  base64: string;
  mediaType: string;
  name?: string;
  size?: number;
  file?: File;
}

/**
 * A chat attachment whose bytes live in remote storage (PocketBase). Only
 * lightweight metadata is persisted in the session JSON.
 *
 * `status`, `localUrl`, and `localFile` are transient: they exist while the
 * attachment lives in the draft store and must be stripped before the
 * attachment is written to a message.
 *
 * `url` is absolute while the attachment is in the draft, but is persisted as a
 * root-relative reference (domain stripped) so it survives a domain change;
 * resolve it with `resolveAttachmentUrl` before use.
 */
export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  status?: "uploading" | "done" | "error";
  localUrl?: string;
  localFile?: File;
}

export interface TokenUsage {
  input: number;
  output: number;
}

export type MessageRole = "user" | "assistant";

export interface Message {
  id: string;
  role: MessageRole;
  parts: MessagePart[];
  /**
   * @deprecated Tool calls are derived from `parts` with `toolCallsOf`. Kept
   * only so very old exports that had no `parts` still load; nothing writes it.
   */
  toolCalls?: ToolCallBlock[];
  status?: MessageStatus;
  modelId?: ModelId;
  // Legacy: reasoning now streams as a `reasoning` part. Kept so older
  // persisted messages still render.
  reasoning?: string;
  attachments?: ChatAttachment[];
  /** Journal entries the user referenced when sending this message. */
  refs?: JournalRef[];
  tokenUsage: TokenUsage;
  createdAt?: number;
}

export const isTextPart = (part: MessagePart): part is TextPart =>
  part.type === "text";

export const isToolCallPart = (part: MessagePart): part is ToolCallPart =>
  part.type === "tool-call";

export const isReasoningPart = (part: MessagePart): part is ReasoningPart =>
  part.type === "reasoning";

export const messageText = (message: Pick<Message, "parts">): string =>
  message.parts
    .filter(isTextPart)
    .map((part) => part.text)
    .join("");

export const toolCallsOf = (parts: MessagePart[]): ToolCallBlock[] =>
  parts.filter(isToolCallPart).map((part) => ({
    id: part.id,
    toolName: part.toolName,
    input: part.input,
    state: part.state,
    output: part.output,
    approval: part.approval,
  }));

export interface SessionMeta {
  id: string;
  title: string;
  accessMode: AccessMode;
  folders?: FsRoot[];
  groups: SessionGroups;
  modelId: ModelId;
  persona: PersonaId;
  branchOf?: string;
  archived?: boolean;
  /** When the thread was settled: done, not filed away. */
  settledAt?: number;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
  titleGenerated?: boolean;
  /** A native tool approval is waiting in this session. */
  pendingApproval?: boolean;
  readOnly?: boolean;
  legacyMedia?: boolean;
}

export type ScopeEventKind = "folder" | "tool" | "access";

/**
 * A scope change recorded in the transcript. Chat and agent are one surface, so
 * the thread has to show when access widened: a quiet marker between turns,
 * not a toast.
 */
export interface ScopeEvent {
  id: string;
  at: number;
  kind: ScopeEventKind;
  title: string;
  detail?: string;
}

export interface SessionData {
  messages: ChatUIMessage[];
  events?: ScopeEvent[];
}

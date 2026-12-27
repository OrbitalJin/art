import type { ModelId } from "@/lib/ai/models";
import type { FsRoot } from "@/lib/fs";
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

export const ACCESS_MODES: readonly AccessMode[] = [
  "readonly",
  "confirm",
  "autonomous",
];

export const ACCESS_MODE_DESCRIPTIONS: Record<AccessMode, string> = {
  readonly:
    "The assistant can read, search, and ask questions. It cannot change anything.",
  confirm:
    "Reads run freely. Every write pauses here for your approval.",
  autonomous:
    "Writes run without asking. Only use this on folders you trust.",
};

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

export interface SessionMeta {
  id: string;
  title: string;
  accessMode: AccessMode;
  folders?: FsRoot[];
  groups: SessionGroups;
  modelId: ModelId;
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
  /**
   * @deprecated Memory is a tool group now (`groups.memory`). Kept so old
   * session files can be migrated on hydrate.
   */
  memoryEnabled?: boolean;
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

import type { InferUITools, UIDataTypes, UIMessage } from "ai";
import type { ModelId } from "@/lib/ai/models";
import type { JournalRef } from "@/lib/journal/ref";
import {
  LEGACY_MEMORY_FORGET_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  LEGACY_MEMORY_UPDATE_TOOL_NAME,
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import type { ChatTools } from "./chat-tools";
import type {
  ShardReceiptEntry,
  MemoryTurn,
} from "@/lib/memory/prompt";
import { SHARD_KINDS, type ShardKind, type ShardSource } from "@/lib/memory/types";
import type {
  ChatAttachment,
  MessageStatus,
  ToolApproval,
  ToolCallBlock,
} from "@/lib/store/session/types";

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
  /** Non-core shard ids injected into this turn, for the recall footer. */
  shardRefs?: string[];
  /** The receipt snapshot as injected; legacy messages fall back to `shardRefs`. */
  shardReceipt?: ShardReceiptEntry[];
  /** Retired name for `shardRefs`; read only for messages from older installs. */
  memoryRefs?: string[];
  /** Retired name for `shardReceipt`; read only for messages from older installs. */
  memoryReceipt?: ShardReceiptEntry[];
  /** The memory snapshot that started this turn, restored on a resumed approval. */
  memory?: MemoryTurn;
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

/**
 * A pending approval from a session written before the rename still names a
 * `memory_*` tool. Resolve it under the active `shard_*` name so the resumed
 * turn finds an executable tool, without putting retired names in any per-turn
 * tool set.
 */
const ACTIVE_TOOL_NAME: Readonly<Record<string, string>> = {
  [LEGACY_MEMORY_SEARCH_TOOL_NAME]: SHARD_SEARCH_TOOL_NAME,
  [LEGACY_MEMORY_READ_TOOL_NAME]: SHARD_READ_TOOL_NAME,
  [LEGACY_MEMORY_SAVE_TOOL_NAME]: SHARD_SAVE_TOOL_NAME,
  [LEGACY_MEMORY_UPDATE_TOOL_NAME]: SHARD_UPDATE_TOOL_NAME,
  [LEGACY_MEMORY_FORGET_TOOL_NAME]: SHARD_FORGET_TOOL_NAME,
};

const withActiveToolName = (part: AnyPart): AnyPart => {
  const name = toolNameOfPart(part);
  const active = name ? ACTIVE_TOOL_NAME[name] : undefined;
  if (!active) return part;
  if (part.type === "dynamic-tool") return { ...part, toolName: active };
  return { ...part, type: `tool-${active}` } as AnyPart;
};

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
  const toolName = toolNameOfPart(part)!;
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

/** Text parts concatenated in order: the one place prose is joined. */
const partsText = (
  parts: ReadonlyArray<{ type: string; text?: string }>,
): string =>
  parts.flatMap((part) => (part.type === "text" ? [part.text ?? ""] : [])).join("");

/** A message's prose: its text parts, concatenated in order. */
export const textOf = (message: ChatUIMessage): string => partsText(message.parts);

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

/** Non-core shard ids injected into the turn; empty for core-only or off. */
export const shardRefsOf = (message: ChatUIMessage): string[] =>
  message.metadata?.shardRefs ?? message.metadata?.memoryRefs ?? [];

/** The persisted receipt snapshot; legacy messages fall back to the old field. */
export const shardReceiptOf = (
  message: ChatUIMessage,
): ShardReceiptEntry[] | undefined =>
  message.metadata?.shardReceipt ?? message.metadata?.memoryReceipt;

const RECALL_TOOL_NAMES = new Set<string>([
  SHARD_SEARCH_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
]);

const isShardKind = (value: unknown): value is ShardKind =>
  typeof value === "string" && (SHARD_KINDS as readonly string[]).includes(value);

const receiptEntryFrom = (raw: unknown): ShardReceiptEntry | null => {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.id !== "string" ||
    typeof value.statement !== "string" ||
    !isShardKind(value.kind)
  ) {
    return null;
  }
  return {
    id: value.id,
    kind: value.kind,
    statement: value.statement,
    ...(value.source && typeof value.source === "object"
      ? { source: value.source as ShardSource }
      : {}),
  };
};

/**
 * Shards the model pulled into context through a memory lookup tool. Prompt
 * injection stamps its own receipt at send time; this covers the lookup path
 * so the recall hint reflects both triggers through one ledger.
 */
export const recallEntriesOf = (
  message: ChatUIMessage,
): ShardReceiptEntry[] => {
  const byId = new Map<string, ShardReceiptEntry>();
  const add = (raw: unknown): void => {
    const entry = receiptEntryFrom(raw);
    if (entry && !byId.has(entry.id)) byId.set(entry.id, entry);
  };

  for (const part of message.parts) {
    const name = toolNameOfPart(part);
    if (!name || !RECALL_TOOL_NAMES.has(name)) continue;
    const p = part as unknown as ToolPartShape;
    if (p.state !== "output-available") continue;

    if (name === SHARD_SEARCH_TOOL_NAME || name === LEGACY_MEMORY_SEARCH_TOOL_NAME) {
      const output = p.output as { items?: unknown } | undefined;
      if (Array.isArray(output?.items)) for (const item of output.items) add(item);
    } else {
      const output = p.output as { found?: boolean; item?: unknown } | undefined;
      if (output?.found) add(output.item);
    }
  }

  return [...byId.values()];
};

/** Merge lookup-recalled shards into the message's persisted receipt. */
export const withRecallReceipt = (message: ChatUIMessage): ChatUIMessage => {
  const recalled = recallEntriesOf(message);
  if (recalled.length === 0) return message;

  const existing = shardReceiptOf(message) ?? [];
  const seen = new Set(existing.map((entry) => entry.id));
  const receipt = [
    ...existing,
    ...recalled.filter((entry) => !seen.has(entry.id)),
  ];
  const refs = [...new Set([...shardRefsOf(message), ...receipt.map((entry) => entry.id)])];

  return {
    ...message,
    metadata: {
      ...message.metadata,
      shardReceipt: receipt,
      shardRefs: refs,
    },
  };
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
      toolName,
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
  let renamed = false;
  const parts = message.parts
    .filter((part) => {
      if (toolNameOfPart(part) === null) return true;
      const state = (part as unknown as ToolPartShape).state;
      return KEPT_TOOL_STATES.has(state);
    })
    .map((part) => {
      const next = withActiveToolName(part);
      if (next !== part) renamed = true;
      return next;
    });
  const staleStatus =
    message.metadata?.status === "streaming" ||
    message.metadata?.status === "thinking";

  if (!staleStatus && !renamed && parts.length === message.parts.length) {
    return message;
  }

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

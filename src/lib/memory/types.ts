export type ShardKind =
  | "fact"
  | "preference"
  | "person"
  | "project"
  | "event"
  | "rule";

export type ShardStatus = "active" | "pending" | "superseded" | "archived";

export type ShardOrigin = "stated" | "inferred";

export type MemoryMode = "auto" | "ask" | "off";

export const SHARD_KINDS: readonly ShardKind[] = [
  "fact",
  "preference",
  "person",
  "project",
  "event",
  "rule",
];

export const SHARD_STATUSES: readonly ShardStatus[] = [
  "active",
  "pending",
  "superseded",
  "archived",
];

export const SHARD_ORIGINS: readonly ShardOrigin[] = ["stated", "inferred"];

export const MEMORY_MODES: readonly MemoryMode[] = ["auto", "ask", "off"];

export interface ShardEvidence {
  quote?: string;
  messageId?: string;
}

export interface ShardSource {
  sessionId?: string;
  messageId?: string;
  journalId?: string;
  manual?: boolean;
}

export interface Shard {
  id: string;
  kind: ShardKind;
  statement: string;
  detail?: string;
  tags: string[];
  subject?: string;
  status: ShardStatus;
  origin: ShardOrigin;
  confidence: number;
  evidence?: ShardEvidence[];
  importance: 1 | 2 | 3;
  pinned: boolean;
  source?: ShardSource;
  supersedes?: string;
  createdAt: number;
  updatedAt: number;
  lastUsedAt?: number;
  useCount: number;
  expiresAt?: number;
  confirmedAt?: number;
  dismissedReason?: string;
}

export interface ShardDraft {
  kind: ShardKind;
  statement: string;
  detail?: string;
  tags?: string[];
  subject?: string;
  importance?: 1 | 2 | 3;
  expiresAt?: number;
  /** The user's supporting words, persisted with their chat message id. */
  evidence?: ShardEvidence[];
  source?: ShardSource;
  supersedes?: string;
}

export interface ShardPatch {
  statement?: string;
  detail?: string | null;
  kind?: ShardKind;
  tags?: string[];
  subject?: string | null;
  importance?: 1 | 2 | 3;
  expiresAt?: number | null;
  pinned?: boolean;
  /** Replace the supporting quote(s), or null to clear them. */
  evidence?: ShardEvidence[] | null;
}

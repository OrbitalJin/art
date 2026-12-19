export type MemoryKind =
  | "fact"
  | "preference"
  | "person"
  | "project"
  | "event"
  | "rule";

export type MemoryStatus = "active" | "pending" | "superseded" | "archived";

export type MemoryOrigin = "stated" | "inferred";

export type MemoryMode = "auto" | "ask" | "off";

export const MEMORY_KINDS: readonly MemoryKind[] = [
  "fact",
  "preference",
  "person",
  "project",
  "event",
  "rule",
];

export const MEMORY_STATUSES: readonly MemoryStatus[] = [
  "active",
  "pending",
  "superseded",
  "archived",
];

export const MEMORY_ORIGINS: readonly MemoryOrigin[] = ["stated", "inferred"];

export const MEMORY_MODES: readonly MemoryMode[] = ["auto", "ask", "off"];

export interface MemoryEvidence {
  quote?: string;
  messageId?: string;
}

export interface MemorySource {
  sessionId?: string;
  messageId?: string;
  journalId?: string;
  manual?: boolean;
}

export interface MemoryItem {
  id: string;
  kind: MemoryKind;
  statement: string;
  detail?: string;
  tags: string[];
  subject?: string;
  status: MemoryStatus;
  origin: MemoryOrigin;
  confidence: number;
  evidence?: MemoryEvidence[];
  importance: 1 | 2 | 3;
  pinned: boolean;
  source?: MemorySource;
  supersedes?: string;
  createdAt: number;
  updatedAt: number;
  lastUsedAt?: number;
  useCount: number;
  expiresAt?: number;
  confirmedAt?: number;
  dismissedReason?: string;
}

export interface MemoryDraft {
  kind: MemoryKind;
  statement: string;
  detail?: string;
  tags?: string[];
  subject?: string;
  importance?: 1 | 2 | 3;
  expiresAt?: number;
  source?: MemorySource;
  supersedes?: string;
}

export interface MemoryPatch {
  statement?: string;
  detail?: string | null;
  kind?: MemoryKind;
  tags?: string[];
  subject?: string | null;
  importance?: 1 | 2 | 3;
  expiresAt?: number | null;
  pinned?: boolean;
}

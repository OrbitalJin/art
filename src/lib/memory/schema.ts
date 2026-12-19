import { z } from "zod";
import {
  MEMORY_KINDS,
  MEMORY_ORIGINS,
  MEMORY_STATUSES,
  type MemoryDraft,
  type MemoryItem,
  type MemoryKind,
  type MemoryPatch,
  type MemorySource,
  type MemoryStatus,
} from "./types";

/** Timestamps are epoch milliseconds: finite and non-negative. */
const timestamp = z.number().finite().nonnegative();

export const memorySourceSchema = z
  .object({
    sessionId: z.string().min(1).optional(),
    messageId: z.string().min(1).optional(),
    journalId: z.string().min(1).optional(),
    manual: z.boolean().optional(),
  })
  .strict();

const evidenceSchema = z
  .object({
    quote: z.string().min(1).optional(),
    messageId: z.string().min(1).optional(),
  })
  .strict();

const statement = z.string().trim().min(1, "Statement cannot be empty");

const tags = z.array(z.string().trim().min(1)).default([]);

export const memoryImportanceSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

export const memoryKindSchema = z.enum(
  MEMORY_KINDS as unknown as [MemoryKind, ...MemoryKind[]],
);
export const memoryStatusSchema = z.enum(
  MEMORY_STATUSES as unknown as [MemoryStatus, ...MemoryStatus[]],
);

const expiry = z.number().finite().nonnegative();

export const memoryItemSchema = z
  .object({
    id: z.string().min(1),
    kind: memoryKindSchema,
    statement,
    detail: z.string().optional(),
    tags,
    subject: z.string().optional(),
    status: memoryStatusSchema,
    origin: z.enum([...MEMORY_ORIGINS] as [string, ...string[]]),
    confidence: z.number().finite().min(0).max(1),
    evidence: z.array(evidenceSchema).optional(),
    importance: memoryImportanceSchema,
    pinned: z.boolean(),
    source: memorySourceSchema.optional(),
    supersedes: z.string().min(1).optional(),
    createdAt: timestamp,
    updatedAt: timestamp,
    lastUsedAt: timestamp.optional(),
    useCount: z.number().int().nonnegative(),
    expiresAt: expiry.optional(),
    confirmedAt: timestamp.optional(),
    dismissedReason: z.string().min(1).optional(),
  })
  .strict() as unknown as z.ZodType<MemoryItem>;

export const memoryDraftSchema = z
  .object({
    kind: memoryKindSchema,
    statement,
    detail: z.string().optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
    subject: z.string().optional(),
    importance: memoryImportanceSchema.optional(),
    expiresAt: expiry.optional(),
    source: memorySourceSchema.optional(),
    supersedes: z.string().min(1).optional(),
  })
  .strict() as unknown as z.ZodType<MemoryDraft>;

export const memoryPatchSchema = z
  .object({
    statement: statement.optional(),
    detail: z.string().nullable().optional(),
    kind: memoryKindSchema.optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
    subject: z.string().nullable().optional(),
    importance: memoryImportanceSchema.optional(),
    expiresAt: expiry.nullable().optional(),
    pinned: z.boolean().optional(),
  })
  .strict() as unknown as z.ZodType<MemoryPatch>;

export const memoryFileSchema = z
  .object({
    version: z.literal(1),
    items: z.array(memoryItemSchema),
  })
  .strict();

export const parseMemoryItem = (value: unknown): MemoryItem =>
  memoryItemSchema.parse(value);

export const parseMemoryDraft = (value: unknown): MemoryDraft =>
  memoryDraftSchema.parse(value);

export const parseMemoryPatch = (value: unknown): MemoryPatch =>
  memoryPatchSchema.parse(value);

export interface MakeMemoryItemContext {
  id: string;
  now: number;
  status?: MemoryStatus;
  source?: MemorySource;
  supersedes?: string;
}

/**
 * Builds a validated v1 item from a draft. v1 only stores stated items at full
 * confidence; the forward fields exist so v2 does not need a migration.
 */
export const makeMemoryItem = (
  draft: MemoryDraft,
  ctx: MakeMemoryItemContext,
): MemoryItem => {
  const parsed = parseMemoryDraft(draft);
  return parseMemoryItem({
    id: ctx.id,
    kind: parsed.kind,
    statement: parsed.statement,
    detail: parsed.detail,
    tags: parsed.tags ?? [],
    subject: parsed.subject,
    status: ctx.status ?? "active",
    origin: "stated",
    confidence: 1,
    importance: parsed.importance ?? 2,
    pinned: false,
    source: parsed.source ?? ctx.source,
    supersedes: parsed.supersedes ?? ctx.supersedes,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    useCount: 0,
    expiresAt: parsed.expiresAt,
  });
};

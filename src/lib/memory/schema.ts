import { z } from "zod";
import {
  SHARD_KINDS,
  SHARD_ORIGINS,
  SHARD_STATUSES,
  type ShardDraft,
  type Shard,
  type ShardKind,
  type ShardPatch,
  type ShardSource,
  type ShardStatus,
} from "./types";

/** Timestamps are epoch milliseconds: finite and non-negative. */
const timestamp = z.number().finite().nonnegative();

export const shardSourceSchema = z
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

export const shardImportanceSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

export const shardKindSchema = z.enum(
  SHARD_KINDS as unknown as [ShardKind, ...ShardKind[]],
);
export const shardStatusSchema = z.enum(
  SHARD_STATUSES as unknown as [ShardStatus, ...ShardStatus[]],
);

const expiry = z.number().finite().nonnegative();

export const shardSchema = z
  .object({
    id: z.string().min(1),
    kind: shardKindSchema,
    statement,
    detail: z.string().optional(),
    tags,
    subject: z.string().optional(),
    status: shardStatusSchema,
    origin: z.enum([...SHARD_ORIGINS] as [string, ...string[]]),
    confidence: z.number().finite().min(0).max(1),
    evidence: z.array(evidenceSchema).optional(),
    importance: shardImportanceSchema,
    pinned: z.boolean(),
    source: shardSourceSchema.optional(),
    supersedes: z.string().min(1).optional(),
    createdAt: timestamp,
    updatedAt: timestamp,
    lastUsedAt: timestamp.optional(),
    useCount: z.number().int().nonnegative(),
    expiresAt: expiry.optional(),
    confirmedAt: timestamp.optional(),
    dismissedReason: z.string().min(1).optional(),
  })
  .strict() as unknown as z.ZodType<Shard>;

export const shardDraftSchema = z
  .object({
    kind: shardKindSchema,
    statement,
    detail: z.string().optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
    subject: z.string().optional(),
    importance: shardImportanceSchema.optional(),
    expiresAt: expiry.optional(),
    evidence: z.array(evidenceSchema).optional(),
    source: shardSourceSchema.optional(),
    supersedes: z.string().min(1).optional(),
  })
  .strict() as unknown as z.ZodType<ShardDraft>;

export const shardPatchSchema = z
  .object({
    statement: statement.optional(),
    detail: z.string().nullable().optional(),
    kind: shardKindSchema.optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
    subject: z.string().nullable().optional(),
    importance: shardImportanceSchema.optional(),
    expiresAt: expiry.nullable().optional(),
    pinned: z.boolean().optional(),
    evidence: z.array(evidenceSchema).nullable().optional(),
  })
  .strict() as unknown as z.ZodType<ShardPatch>;

export const memoryFileSchema = z
  .object({
    version: z.literal(1),
    items: z.array(shardSchema),
  })
  .strict();

export const parseShard = (value: unknown): Shard =>
  shardSchema.parse(value);

export const parseShardDraft = (value: unknown): ShardDraft =>
  shardDraftSchema.parse(value);

export const parseShardPatch = (value: unknown): ShardPatch =>
  shardPatchSchema.parse(value);

export interface MakeShardContext {
  id: string;
  now: number;
  status?: ShardStatus;
  source?: ShardSource;
  supersedes?: string;
}

/**
 * Builds a validated v1 item from a draft. v1 only stores stated items at full
 * confidence; the forward fields exist so v2 does not need a migration.
 */
export const makeShard = (
  draft: ShardDraft,
  ctx: MakeShardContext,
): Shard => {
  const parsed = parseShardDraft(draft);
  return parseShard({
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
    evidence: parsed.evidence,
    source: parsed.source ?? ctx.source,
    supersedes: parsed.supersedes ?? ctx.supersedes,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    useCount: 0,
    expiresAt: parsed.expiresAt,
  });
};

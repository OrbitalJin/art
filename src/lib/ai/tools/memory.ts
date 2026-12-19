import { tool, type ToolSet } from "ai";
import { z } from "zod";
import {
  shardImportanceSchema,
  shardSchema,
  shardKindSchema,
  shardStatusSchema,
} from "@/lib/memory/schema";
import { ensureMemoryReady, useMemoryStore } from "@/lib/memory/store";
import type {
  ShardDraft,
  Shard,
  MemoryMode,
  ShardPatch,
} from "@/lib/memory/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { writeTool } from "./define";

/** The active tool names. One record is a shard. */
export const SHARD_SEARCH_TOOL_NAME = "shard_search";
export const SHARD_READ_TOOL_NAME = "shard_read";
export const SHARD_SAVE_TOOL_NAME = "shard_save";
export const SHARD_UPDATE_TOOL_NAME = "shard_update";
export const SHARD_FORGET_TOOL_NAME = "shard_forget";

/**
 * Retired names kept only for historical transcripts and pending approvals.
 * They are registered in `CHAT_TOOLS` so old tool parts still validate and
 * convert, and the renderer registry maps them to the same cards, but they are
 * never part of a per-turn active set.
 */
export const LEGACY_MEMORY_SEARCH_TOOL_NAME = "memory_search";
export const LEGACY_MEMORY_READ_TOOL_NAME = "memory_read";
export const LEGACY_MEMORY_SAVE_TOOL_NAME = "memory_save";
export const LEGACY_MEMORY_UPDATE_TOOL_NAME = "memory_update";
export const LEGACY_MEMORY_FORGET_TOOL_NAME = "memory_forget";

const kindSchema = shardKindSchema;
const statusSchema = shardStatusSchema;
const importanceSchema = shardImportanceSchema;

const item = shardSchema;

export const shardSearchInputSchema = z.object({
  query: z
    .string()
    .optional()
    .describe("Case-insensitive text to match in statements, details, tags, or subjects."),
  kind: kindSchema.optional().describe("Only return shards of this kind."),
  status: statusSchema
    .optional()
    .describe("Only return shards with this status. Defaults to active."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum number of shards to return. Defaults to 10."),
});

export const shardSearchOutputSchema = z.object({
  items: z.array(item),
  count: z.number().int().nonnegative(),
});

export const shardReadInputSchema = z.object({
  id: z.string().min(1).describe("The shard id, e.g. M-04."),
});

export const shardReadOutputSchema = z.object({
  found: z.boolean(),
  item: item.optional(),
  error: z.string().optional(),
});

export const shardSaveInputSchema = z.object({
  kind: kindSchema.describe("The kind of shard."),
  statement: z
    .string()
    .min(1)
    .describe("One atomic statement, in the user's words where possible."),
  detail: z.string().optional().describe("Optional extra context for the shard."),
  tags: z.array(z.string()).optional(),
  subject: z
    .string()
    .optional()
    .describe("What the statement is about, e.g. 'home' or 'coffee'. Helps dedupe."),
  importance: importanceSchema.optional(),
  expiresAt: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Epoch milliseconds for a time-bound event."),
  supersedes: z
    .string()
    .optional()
    .describe("Id of an existing shard this statement replaces."),
});

export const shardSaveOutputSchema = z.object({
  ok: z.boolean(),
  item: item.optional(),
  status: statusSchema.optional(),
  /** "created" | "updated" | "superseded"; lets Undo reverse the right thing. */
  outcome: z.enum(["created", "updated", "superseded"]).optional(),
  /** The shard as it was before this save, for an exact Undo. */
  previous: item.optional(),
  error: z.string().optional(),
});

export const shardUpdateInputSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1).optional(),
  detail: z.string().nullable().optional(),
  kind: kindSchema.optional(),
  tags: z.array(z.string()).optional(),
  subject: z.string().nullable().optional(),
  importance: importanceSchema.optional(),
  expiresAt: z.number().int().positive().nullable().optional(),
  pinned: z.boolean().optional(),
});

export const shardUpdateOutputSchema = z.object({
  ok: z.boolean(),
  item: item.optional(),
  error: z.string().optional(),
});

export const shardForgetInputSchema = z.object({
  id: z.string().min(1),
});

export const shardForgetOutputSchema = z.object({
  ok: z.boolean(),
  item: item.optional(),
  error: z.string().optional(),
});

export const shardToolSchemas = {
  [SHARD_SEARCH_TOOL_NAME]: {
    input: shardSearchInputSchema,
    output: shardSearchOutputSchema,
  },
  [SHARD_READ_TOOL_NAME]: {
    input: shardReadInputSchema,
    output: shardReadOutputSchema,
  },
  [SHARD_SAVE_TOOL_NAME]: {
    input: shardSaveInputSchema,
    output: shardSaveOutputSchema,
  },
  [SHARD_UPDATE_TOOL_NAME]: {
    input: shardUpdateInputSchema,
    output: shardUpdateOutputSchema,
  },
  [SHARD_FORGET_TOOL_NAME]: {
    input: shardForgetInputSchema,
    output: shardForgetOutputSchema,
  },
} as const;

export { ensureMemoryReady };

const currentMode = (): MemoryMode => useSettingsStore.getState().memoryMode;

const offError = "Memory is off in this session.";

export interface ShardToolOptions {
  /** Written to `source.sessionId` on captures so the inspector can link back. */
  sessionId?: string;
  /**
   * The mode captured when the turn was sent. A switch to auto/ask/off while
   * the turn runs applies to the next turn, not the tool calls already in it.
   */
  mode?: MemoryMode;
  /**
   * Live per-session check at execution time. A tool can be approved after the
   * session switched memory off, so the write path re-asks rather than trusting
   * the tool set that was assembled for the turn.
   */
  sessionEnabled?: () => boolean;
}

const effectiveMode = (options: ShardToolOptions): MemoryMode =>
  options.mode ?? currentMode();

const memoryDisabled = (options: ShardToolOptions): boolean => {
  if (effectiveMode(options) === "off") return true;
  return options.sessionEnabled ? !options.sessionEnabled() : false;
};

const normalize = (text: string): string => text.toLowerCase();

const matchesQuery = (shard: Shard, query: string): boolean => {
  const needle = normalize(query.trim());
  if (!needle) return true;

  return [shard.statement, shard.detail ?? "", shard.subject ?? "", ...shard.tags]
    .map(normalize)
    .some((field) => field.includes(needle));
};

export type ShardSearchInput = z.infer<typeof shardSearchInputSchema>;
export type ShardSearchOutput = z.infer<typeof shardSearchOutputSchema>;
export type ShardReadOutput = z.infer<typeof shardReadOutputSchema>;
export type ShardSaveOutput = z.infer<typeof shardSaveOutputSchema>;
export type ShardUpdateOutput = z.infer<typeof shardUpdateOutputSchema>;
export type ShardForgetOutput = z.infer<typeof shardForgetOutputSchema>;

export const shardTools = (options: ShardToolOptions = {}): ToolSet => ({
  [SHARD_SEARCH_TOOL_NAME]: tool({
    title: "Search memory",
    description:
      "Search the user's memory for shards by text, kind, or status. Use it " +
      "before saving to avoid duplicates, and when the user asks what you " +
      "remember. Pending, superseded, and archived shards are hidden unless " +
      "you ask for that status.",
    inputSchema: shardSearchInputSchema,
    outputSchema: shardSearchOutputSchema,
    execute: async ({
      query,
      kind,
      status,
      limit = 10,
    }): Promise<ShardSearchOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { items: [], count: 0 };

      const wanted = status ?? "active";
      const items = useMemoryStore
        .getState()
        .items.filter(
          (entry) =>
            entry.status === wanted &&
            (kind === undefined || entry.kind === kind) &&
            (query === undefined || matchesQuery(entry, query)),
        )
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, limit);

      return { items, count: items.length };
    },
  }),

  [SHARD_READ_TOOL_NAME]: tool({
    title: "Read shard",
    description:
      "Read one shard by id. Use it when you have an id from a search " +
      "or from the MEMORY prompt section and need the full shard.",
    inputSchema: shardReadInputSchema,
    outputSchema: shardReadOutputSchema,
    execute: async ({ id }): Promise<ShardReadOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { found: false, error: hydrationError };

      const found = useMemoryStore.getState().selectors.byId(id);
      if (!found) return { found: false, error: `No shard with id ${id}.` };
      return { found: true, item: found };
    },
  }),

  [SHARD_SAVE_TOOL_NAME]: writeTool({
    title: "Save shard",
    description:
      "Save one durable, user-stated fact about the user as a shard. Search " +
      "first and update instead of duplicating. Use `supersedes` when the new " +
      "statement replaces an old one. Never save secrets, tool output, tasks, " +
      "journal content, or anything the user did not state.",
    inputSchema: shardSaveInputSchema,
    outputSchema: shardSaveOutputSchema,
    execute: async (input): Promise<ShardSaveOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { ok: false, error: hydrationError };

      const mode = effectiveMode(options);
      if (memoryDisabled(options)) return { ok: false, error: offError };

      const draft: ShardDraft = {
        kind: input.kind,
        statement: input.statement,
        detail: input.detail,
        tags: input.tags,
        subject: input.subject,
        importance: input.importance,
        expiresAt: input.expiresAt,
        supersedes: input.supersedes,
        source: options.sessionId ? { sessionId: options.sessionId } : undefined,
      };

      const result = useMemoryStore
        .getState()
        .save(draft, { mode, now: Date.now() });

      if (!result.ok) return { ok: false, error: result.error };
      return {
        ok: true,
        item: result.item,
        status: result.status,
        outcome: result.outcome,
        previous: result.previous ?? undefined,
      };
    },
  }),

  [SHARD_UPDATE_TOOL_NAME]: writeTool({
    title: "Update shard",
    description:
      "Edit an existing shard in place. Only the fields you send change; " +
      "send null to clear detail, subject, or expiry. Use this rather than " +
      "saving a near-duplicate.",
    inputSchema: shardUpdateInputSchema,
    outputSchema: shardUpdateOutputSchema,
    execute: async ({ id, ...input }): Promise<ShardUpdateOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { ok: false, error: hydrationError };

      if (memoryDisabled(options)) return { ok: false, error: offError };

      const patch: ShardPatch = { ...input };
      const result = useMemoryStore.getState().update(id, patch, Date.now());
      if (!result.ok) return { ok: false, error: result.error };
      return { ok: true, item: result.item };
    },
  }),

  [SHARD_FORGET_TOOL_NAME]: writeTool({
    title: "Forget shard",
    description:
      "Permanently remove one shard by id. This always asks the user " +
      "first. Use it when they ask you to forget something.",
    inputSchema: shardForgetInputSchema,
    outputSchema: shardForgetOutputSchema,
    needsApproval: true,
    execute: async ({ id }): Promise<ShardForgetOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { ok: false, error: hydrationError };

      if (memoryDisabled(options)) return { ok: false, error: offError };

      const existing = useMemoryStore.getState().selectors.byId(id);
      if (!existing) return { ok: false, error: `No shard with id ${id}.` };

      useMemoryStore.getState().forget(id);
      return { ok: true, item: existing };
    },
  }),
});

export type ShardToolName = keyof ReturnType<typeof shardTools>;

/**
 * Retired `memory_*` descriptors. They carry the same input and output schemas
 * as their active `shard_*` counterparts so a historical tool part validates,
 * but they have no `execute`: nothing runs from them.
 */
export const legacyMemoryTools = (): ToolSet => ({
  [LEGACY_MEMORY_SEARCH_TOOL_NAME]: tool({
    title: "Search memory",
    description: "Retired memory search tool; kept for transcript compatibility.",
    inputSchema: shardSearchInputSchema,
    outputSchema: shardSearchOutputSchema,
  }),
  [LEGACY_MEMORY_READ_TOOL_NAME]: tool({
    title: "Read shard",
    description: "Retired memory read tool; kept for transcript compatibility.",
    inputSchema: shardReadInputSchema,
    outputSchema: shardReadOutputSchema,
  }),
  [LEGACY_MEMORY_SAVE_TOOL_NAME]: tool({
    title: "Save shard",
    description: "Retired memory save tool; kept for transcript compatibility.",
    inputSchema: shardSaveInputSchema,
    outputSchema: shardSaveOutputSchema,
  }),
  [LEGACY_MEMORY_UPDATE_TOOL_NAME]: tool({
    title: "Update shard",
    description: "Retired memory update tool; kept for transcript compatibility.",
    inputSchema: shardUpdateInputSchema,
    outputSchema: shardUpdateOutputSchema,
  }),
  [LEGACY_MEMORY_FORGET_TOOL_NAME]: tool({
    title: "Forget shard",
    description: "Retired memory forget tool; kept for transcript compatibility.",
    inputSchema: shardForgetInputSchema,
    outputSchema: shardForgetOutputSchema,
  }),
});

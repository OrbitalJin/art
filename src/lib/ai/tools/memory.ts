import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { memoryItemSchema } from "@/lib/memory/schema";
import { ensureMemoryReady, useMemoryStore } from "@/lib/memory/store";
import {
  MEMORY_KINDS,
  MEMORY_STATUSES,
  type MemoryDraft,
  type MemoryItem,
  type MemoryKind,
  type MemoryMode,
  type MemoryPatch,
  type MemoryStatus,
} from "@/lib/memory/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { writeTool } from "./define";

export const MEMORY_SEARCH_TOOL_NAME = "memory_search";
export const MEMORY_READ_TOOL_NAME = "memory_read";
export const MEMORY_SAVE_TOOL_NAME = "memory_save";
export const MEMORY_UPDATE_TOOL_NAME = "memory_update";
export const MEMORY_FORGET_TOOL_NAME = "memory_forget";

const kindSchema = z.enum(
  MEMORY_KINDS as unknown as [MemoryKind, ...MemoryKind[]],
);
const statusSchema = z.enum(
  MEMORY_STATUSES as unknown as [MemoryStatus, ...MemoryStatus[]],
);
const importanceSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const item = memoryItemSchema;

export const memorySearchInputSchema = z.object({
  query: z
    .string()
    .optional()
    .describe("Case-insensitive text to match in statements, details, tags, or subjects."),
  kind: kindSchema.optional().describe("Only return items of this kind."),
  status: statusSchema
    .optional()
    .describe("Only return items with this status. Defaults to active."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum number of items to return. Defaults to 10."),
});

export const memorySearchOutputSchema = z.object({
  items: z.array(item),
  count: z.number().int().nonnegative(),
});

export const memoryReadInputSchema = z.object({
  id: z.string().min(1).describe("The memory id, e.g. M-04."),
});

export const memoryReadOutputSchema = z.object({
  found: z.boolean(),
  item: item.optional(),
  error: z.string().optional(),
});

export const memorySaveInputSchema = z.object({
  kind: kindSchema.describe("The kind of memory."),
  statement: z
    .string()
    .min(1)
    .describe("One atomic statement, in the user's words where possible."),
  detail: z.string().optional().describe("Optional extra context for the item."),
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
    .describe("Id of an existing item this statement replaces."),
});

export const memorySaveOutputSchema = z.object({
  ok: z.boolean(),
  item: item.optional(),
  status: statusSchema.optional(),
  /** "created" | "updated" | "superseded"; lets Undo reverse the right thing. */
  outcome: z.enum(["created", "updated", "superseded"]).optional(),
  /** The item as it was before this save, for an exact Undo. */
  previous: item.optional(),
  error: z.string().optional(),
});

export const memoryUpdateInputSchema = z.object({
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

export const memoryUpdateOutputSchema = z.object({
  ok: z.boolean(),
  item: item.optional(),
  error: z.string().optional(),
});

export const memoryForgetInputSchema = z.object({
  id: z.string().min(1),
});

export const memoryForgetOutputSchema = z.object({
  ok: z.boolean(),
  item: item.optional(),
  error: z.string().optional(),
});

export const memoryToolSchemas = {
  [MEMORY_SEARCH_TOOL_NAME]: {
    input: memorySearchInputSchema,
    output: memorySearchOutputSchema,
  },
  [MEMORY_READ_TOOL_NAME]: {
    input: memoryReadInputSchema,
    output: memoryReadOutputSchema,
  },
  [MEMORY_SAVE_TOOL_NAME]: {
    input: memorySaveInputSchema,
    output: memorySaveOutputSchema,
  },
  [MEMORY_UPDATE_TOOL_NAME]: {
    input: memoryUpdateInputSchema,
    output: memoryUpdateOutputSchema,
  },
  [MEMORY_FORGET_TOOL_NAME]: {
    input: memoryForgetInputSchema,
    output: memoryForgetOutputSchema,
  },
} as const;

export { ensureMemoryReady };

const currentMode = (): MemoryMode => useSettingsStore.getState().memoryMode;

const offError = "Memory is off in this session.";

export interface MemoryToolOptions {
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

const effectiveMode = (options: MemoryToolOptions): MemoryMode =>
  options.mode ?? currentMode();

const memoryDisabled = (options: MemoryToolOptions): boolean => {
  if (effectiveMode(options) === "off") return true;
  return options.sessionEnabled ? !options.sessionEnabled() : false;
};

const normalize = (text: string): string => text.toLowerCase();

const matchesQuery = (item: MemoryItem, query: string): boolean => {
  const needle = normalize(query.trim());
  if (!needle) return true;

  return [item.statement, item.detail ?? "", item.subject ?? "", ...item.tags]
    .map(normalize)
    .some((field) => field.includes(needle));
};

export type MemorySearchInput = z.infer<typeof memorySearchInputSchema>;
export type MemorySearchOutput = z.infer<typeof memorySearchOutputSchema>;
export type MemoryReadOutput = z.infer<typeof memoryReadOutputSchema>;
export type MemorySaveOutput = z.infer<typeof memorySaveOutputSchema>;
export type MemoryUpdateOutput = z.infer<typeof memoryUpdateOutputSchema>;
export type MemoryForgetOutput = z.infer<typeof memoryForgetOutputSchema>;

export const memoryTools = (options: MemoryToolOptions = {}): ToolSet => ({
  [MEMORY_SEARCH_TOOL_NAME]: tool({
    title: "Search memory",
    description:
      "Search the user's memory notebook by text, kind, or status. Use it " +
      "before saving to avoid duplicates, and when the user asks what you " +
      "remember. Pending, superseded, and archived items are hidden unless " +
      "you ask for that status.",
    inputSchema: memorySearchInputSchema,
    outputSchema: memorySearchOutputSchema,
    execute: async ({
      query,
      kind,
      status,
      limit = 10,
    }): Promise<MemorySearchOutput> => {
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

  [MEMORY_READ_TOOL_NAME]: tool({
    title: "Read memory",
    description:
      "Read one memory item by id. Use it when you have an id from a search " +
      "or from the MEMORY prompt section and need the full item.",
    inputSchema: memoryReadInputSchema,
    outputSchema: memoryReadOutputSchema,
    execute: async ({ id }): Promise<MemoryReadOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { found: false, error: hydrationError };

      const found = useMemoryStore.getState().selectors.byId(id);
      if (!found) return { found: false, error: `No memory with id ${id}.` };
      return { found: true, item: found };
    },
  }),

  [MEMORY_SAVE_TOOL_NAME]: writeTool({
    title: "Save memory",
    description:
      "Save one durable, user-stated fact about the user. Search first and " +
      "update instead of duplicating. Use `supersedes` when the new statement " +
      "replaces an old one. Never save secrets, tool output, tasks, journal " +
      "content, or anything the user did not state.",
    inputSchema: memorySaveInputSchema,
    outputSchema: memorySaveOutputSchema,
    execute: async (input): Promise<MemorySaveOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { ok: false, error: hydrationError };

      const mode = effectiveMode(options);
      if (memoryDisabled(options)) return { ok: false, error: offError };

      const draft: MemoryDraft = {
        kind: input.kind as MemoryKind,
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

  [MEMORY_UPDATE_TOOL_NAME]: writeTool({
    title: "Update memory",
    description:
      "Edit an existing memory item in place. Only the fields you send change; " +
      "send null to clear detail, subject, or expiry. Use this rather than " +
      "saving a near-duplicate.",
    inputSchema: memoryUpdateInputSchema,
    outputSchema: memoryUpdateOutputSchema,
    execute: async ({ id, ...input }): Promise<MemoryUpdateOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { ok: false, error: hydrationError };

      if (memoryDisabled(options)) return { ok: false, error: offError };

      const patch: MemoryPatch = { ...input };
      const result = useMemoryStore.getState().update(id, patch, Date.now());
      if (!result.ok) return { ok: false, error: result.error };
      return { ok: true, item: result.item };
    },
  }),

  [MEMORY_FORGET_TOOL_NAME]: writeTool({
    title: "Forget memory",
    description:
      "Permanently remove one memory item by id. This always asks the user " +
      "first. Use it when they ask you to forget something.",
    inputSchema: memoryForgetInputSchema,
    outputSchema: memoryForgetOutputSchema,
    needsApproval: true,
    execute: async ({ id }): Promise<MemoryForgetOutput> => {
      const hydrationError = await ensureMemoryReady();
      if (hydrationError) return { ok: false, error: hydrationError };

      if (memoryDisabled(options)) return { ok: false, error: offError };

      const existing = useMemoryStore.getState().selectors.byId(id);
      if (!existing) return { ok: false, error: `No memory with id ${id}.` };

      useMemoryStore.getState().forget(id);
      return { ok: true, item: existing };
    },
  }),
});

export type MemoryToolName = keyof ReturnType<typeof memoryTools>;

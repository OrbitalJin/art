import type { FC } from "react";
import type { LucideIcon } from "lucide-react";
import type { z } from "zod";
import type { ToolCallBlock } from "@/lib/store/session/types";

/**
 * How a tool's result is presented in the message flow. Resolved once in
 * `resolveTool`, so the flow branches on one value.
 */
export type ToolSurface = "ledger" | "card" | "bare" | "question" | "inline";

/**
 * What the tool did to the world. This is the ledger's only vocabulary: a read
 * leaves a hollow node, a write fills it, an ask never becomes a row, and a
 * result keeps its own card.
 */
export type ToolConsequence = "read" | "write" | "ask" | "result";

/** One line in the work ledger. */
export interface LedgerLine {
  verb: string;
  object?: string;
  outcome?: string;
}

export interface RendererProps<I = unknown, O = unknown> {
  block: ToolCallBlock;
  /** The block's input parsed against the tool's input schema, or `null`. */
  input: I | null;
  /** The block's output parsed against the tool's output schema, or `null`. */
  output: O | null;
}

/**
 * One tool's renderer as held in the registry, with its input/output types
 * erased. The registry stores heterogeneous renderers, so this is the only
 * place the I/O types become `unknown`; every renderer file stays typed via
 * `defineRenderer`.
 */
export interface ToolRendererEntry {
  icon: LucideIcon;
  title: string;
  /**
   * Headline shown while the tool is executing; the surface appends "…". Falls
   * back to `title` when omitted.
   */
  executingTitle?: string;
  /** Presentation surface. Defaults from `consequence`. */
  surface?: ToolSurface;
  /**
   * The card's body starts closed: the header is a row that opens it. For a
   * result whose detail is bulkier than the answer it carries.
   */
  collapsed?: boolean;
  /** Ledger consequence. Defaults from `surface`. */
  consequence?: ToolConsequence;
  /** Short verb for the ledger row ("Read", "Rename"). Defaults to `title`'s first word. */
  verb?: string;
  /** Destructive writes render with the madder node. */
  danger?: boolean;
  /** One plain sentence describing what the call intends, for approval. */
  intent?: (input: unknown) => string | null;
  /** Short outcome shown at the end of the ledger row ("+12", "3 matches"). */
  outcome?: (input: unknown, output: unknown | null) => string | undefined;
  /** Short text used where a plain summary is rendered (inline and generic). */
  summary?: (input: unknown) => string | null;
  inputSchema?: z.ZodTypeAny;
  outputSchema?: z.ZodTypeAny;
  Summary?: FC<RendererProps<unknown, unknown>>;
  Detail?: FC<RendererProps<unknown, unknown>>;
}

interface RendererConfig<I, O> {
  icon: LucideIcon;
  title: string;
  executingTitle?: string;
  surface?: ToolSurface;
  collapsed?: boolean;
  consequence?: ToolConsequence;
  verb?: string;
  danger?: boolean;
  intent?: (input: I) => string | null;
  outcome?: (input: I, output: O | null) => string | undefined;
  summary?: (input: I) => string | null;
  inputSchema: z.ZodType<I>;
  outputSchema: z.ZodType<O>;
  Summary?: FC<RendererProps<I, O>>;
  Detail?: FC<RendererProps<I, O>>;
}

/**
 * Declare a tool renderer, keeping `Summary`/`Detail`/`intent` props typed to the
 * tool's schemas while widening to `ToolRendererEntry` for storage. The cast is
 * the single, unavoidable widening point for a heterogeneous component registry.
 */
export const defineRenderer = <I, O>(
  config: RendererConfig<I, O>,
): ToolRendererEntry => config as unknown as ToolRendererEntry;

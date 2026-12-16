import type { ResolvedTool } from "./registry";
import { formatToolName, plural } from "./shared";
import type { LedgerLine, ToolConsequence, ToolRendererEntry } from "./types";

/**
 * The consequence of a call, from the registry when declared and derived from
 * the declared surface otherwise: cards and bare surfaces are structured
 * results, every other tool is a read.
 */
export const consequenceOf = (entry: ToolRendererEntry): ToolConsequence =>
  entry.consequence ??
  (entry.surface === "card" || entry.surface === "bare" ? "result" : "read");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** The path a call is about, for files tools that share one shape. */
const pathOf = (input: Record<string, unknown>): string | undefined =>
  str(input.path) ?? str(input.from);

const objectOf = (input: Record<string, unknown>): string => {
  const from = str(input.from);
  const to = str(input.to);
  if (from && to) return `${from} → ${to}`;

  const path = pathOf(input);
  if (path) return path;

  const glob = str(input.glob);
  const pattern = str(input.pattern);
  if (glob && pattern) return `${pattern} in ${glob}`;
  if (glob) return glob;
  if (pattern) return `/${pattern}/`;

  const urls = Array.isArray(input.urls)
    ? input.urls.filter((value): value is string => typeof value === "string")
    : [];
  if (urls.length === 1) return hostOf(urls[0]);
  if (urls.length > 1) return `${hostOf(urls[0])} +${urls.length - 1}`;

  const url = str(input.url);
  if (url) return hostOf(url);

  const video = str(input.video);
  if (video) return video;

  const query = str(input.query);
  if (query) return `“${query}”`;

  const folder = str(input.folder);
  if (folder) return folder;

  // A task tool names the task it acts on; a batch names how many it touches.
  const task = str(input.task);
  if (task) return task;

  if (Array.isArray(input.tasks)) {
    const first = input.tasks[0];
    const title = isRecord(first) ? str(first.title) : str(first);
    if (input.tasks.length === 1 && title) return title;
    return plural(input.tasks.length, "task");
  }

  const id = str(input.id);
  if (id) return id;

  return "";
};

const outcomeOf = (resolved: ResolvedTool): string | undefined => {
  const { entry, block, input, output } = resolved;

  if (block.state === "error") return "failed";

  const declared = entry.outcome?.(input, output);
  if (declared !== undefined) return declared;

  return Array.isArray(output)
    ? plural(output.length, "entry", "entries")
    : undefined;
};

const verbOf = (entry: ToolRendererEntry, toolName: string): string => {
  if (entry.verb) return entry.verb;
  const title = entry.title || formatToolName(toolName);
  return title.split(" ")[0] || "Run";
};

/**
 * One line for the work ledger: what the call did, to what, and with what
 * result. `ask` and `result` tools never become rows.
 */
export const ledgerLineOf = (resolved: ResolvedTool): LedgerLine | null => {
  const consequence = consequenceOf(resolved.entry);
  if (consequence === "ask" || consequence === "result") return null;

  const input = isRecord(resolved.input) ? resolved.input : {};

  return {
    verb: verbOf(resolved.entry, resolved.block.toolName),
    object: objectOf(input),
    outcome: outcomeOf(resolved),
  };
};

/** A plain sentence describing an approval request, built from its input. */
export const intentOf = (resolved: ResolvedTool): string | null => {
  const { entry, block, input } = resolved;
  if (entry.intent) {
    const custom = entry.intent(input);
    if (custom) return custom;
  }

  const record = isRecord(input) ? input : {};
  const title = entry.title || formatToolName(block.toolName);
  const object = objectOf(record);
  return object ? `${title}: ${object}.` : `${title}.`;
};

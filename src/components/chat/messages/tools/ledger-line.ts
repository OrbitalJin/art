import type { ResolvedTool } from "./registry";
import { formatToolName } from "./shared";
import type { LedgerLine, ToolConsequence, ToolRendererEntry } from "./types";

/**
 * The consequence of a call, from the registry when declared and derived from
 * the surface otherwise: cards and bare surfaces are structured results, every
 * other tool is a read.
 */
export const consequenceOf = (entry: ToolRendererEntry): ToolConsequence =>
  entry.consequence ??
  (entry.surface === "card" || entry.surface === "bare" ? "result" : "read");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const baseName = (path: string): string =>
  path.split(/[\\/]/).filter(Boolean).pop() ?? path;

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

const bytes = (size: number): string => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const linesOf = (text: string): number =>
  text.length === 0 ? 0 : text.split("\n").length;

/** The path a call is about, for files tools that share one shape. */
const pathOf = (input: Record<string, unknown>): string | undefined =>
  str(input.path) ?? str(input.from);

const objectOf = (
  entry: ToolRendererEntry,
  input: Record<string, unknown>,
): string => {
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

  const id = str(input.id);
  if (id) return id;

  return entry.title ? formatToolName(entry.title) : "";
};

const outcomeOf = (
  resolved: ResolvedTool,
  input: Record<string, unknown>,
  output: Record<string, unknown> | unknown[],
): string | undefined => {
  const { block } = resolved;

  if (block.state === "error") return "failed";

  if (Array.isArray(output)) {
    if (block.toolName === "list_folders") {
      return plural(output.length, "folder");
    }
    if (block.toolName === "grep_files" || block.toolName === "search_files") {
      return plural(output.length, "match", "matches");
    }
    return plural(output.length, "entry", "entries");
  }

  const record = isRecord(output) ? output : null;

  switch (block.toolName) {
    case "read_file": {
      const total = record?.totalLines;
      return typeof total === "number" ? plural(total, "line") : undefined;
    }
    case "read_image":
    case "read_pdf":
      return typeof record?.size === "number"
        ? bytes(record.size)
        : undefined;
    case "write_file": {
      const content = str(input.content);
      if (!content) return input.append ? "appended" : "written";
      return `+${linesOf(content)}`;
    }
    case "edit_file": {
      const count = record?.replacements;
      return typeof count === "number" ? plural(count, "edit") : "edited";
    }
    case "move_path":
      return "renamed";
    case "copy_path":
      return "copied";
    case "remove_path":
      return "deleted";
    case "make_dir":
      return "created";
    case "stat":
      return record?.isDirectory ? "folder" : "file";
    case "exa_search":
    case "exa_news":
    case "web_search":
    case "news_search": {
      const results = record?.results;
      return Array.isArray(results)
        ? plural(results.length, "result")
        : undefined;
    }
    case "exa_fetch":
    case "fetch_page": {
      const results = record?.results;
      return Array.isArray(results) ? plural(results.length, "page") : undefined;
    }
    case "youtube_transcript": {
      const segments = record?.segments;
      if (Array.isArray(segments) && segments.length > 0) {
        return plural(segments.length, "segment");
      }
      const words = record?.words;
      return typeof words === "number" ? `${words} words` : undefined;
    }
    case "read_sheet": {
      const rows = record?.rowCount;
      return typeof rows === "number" ? plural(rows, "row") : undefined;
    }
    default:
      return undefined;
  }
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
  const output = Array.isArray(resolved.output)
    ? resolved.output
    : isRecord(resolved.output)
      ? resolved.output
      : null;

  return {
    verb: verbOf(resolved.entry, resolved.block.toolName),
    object: objectOf(resolved.entry, input),
    outcome: outcomeOf(resolved, input, output ?? {}),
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
  const path = str(record.path);
  const from = str(record.from);
  const to = str(record.to);

  switch (block.toolName) {
    case "write_file": {
      const content = str(record.content);
      const size = content ? ` (${plural(linesOf(content), "line")})` : "";
      return record.append
        ? `Append to ${path ?? "the file"}${size}.`
        : `Write ${path ?? "a file"}${size}.`;
    }
    case "edit_file":
      return record.replaceAll
        ? `Replace every occurrence of the text in ${path ?? "the file"}.`
        : `Replace the text in ${path ?? "the file"}.`;
    case "move_path":
      return from && to
        ? `${baseName(from) !== baseName(to) ? "Rename" : "Move"} ${from} to ${to}.`
        : "Move a path.";
    case "copy_path":
      return from && to ? `Copy ${from} to ${to}.` : "Copy a path.";
    case "remove_path":
      return `Delete ${path ?? "a path"}.`;
    case "make_dir":
      return `Create the folder ${path ?? ""}.`.replace(" .", ".");
    default: {
      const title = entry.title || formatToolName(block.toolName);
      const object = objectOf(entry, record);
      return object ? `${title}: ${object}.` : `${title}.`;
    }
  }
};

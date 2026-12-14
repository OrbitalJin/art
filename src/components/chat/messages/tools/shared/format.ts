import type { ToolCallBlock } from "@/lib/store/session/types";

export const formatToolName = (name: string): string => {
  const withSpaces = name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();

  return withSpaces.charAt(0).toUpperCase() + withSpaces.slice(1);
};

const pluralOf = (word: string): string => {
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
};

export const formatCount = (
  value: number,
  singular: string,
  plural = pluralOf(singular),
): string => `${value.toLocaleString()} ${value === 1 ? singular : plural}`;

/** Unlocalized "1 line" / "2 lines", matching the ledger's outcome text. */
export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

/** Lines as the ledger counts them: every split segment, including a trailing blank. */
export const lineCount = (text: string): number =>
  text.length === 0 ? 0 : text.split("\n").length;

/** Compact file size for a ledger outcome ("18 KB", "1.2 MB"). */
export const sizeLabel = (size: number): string => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const errorOf = (output: unknown): string | null => {
  if (!isRecord(output)) return null;
  const error = output.error;
  return typeof error === "string" && error ? error : null;
};

/**
 * The error to show for a block: an `error` field on the output, or a plain
 * string output when the block itself is in the error state.
 */
export const blockErrorOf = (block: ToolCallBlock): string | null => {
  const fromOutput = errorOf(block.output);
  if (fromOutput) return fromOutput;

  if (
    block.state === "error" &&
    typeof block.output === "string" &&
    block.output.trim()
  ) {
    return block.output;
  }

  return null;
};

export const formatValue = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
};

/**
 * Last-resort summary for a tool that declares none: the first meaningful
 * string in its input. Run only after `entry.summary` has returned nothing.
 */
export const fallbackSummaryText = (input: unknown): string | null => {
  if (!isRecord(input)) return null;
  const record = input;

  const candidateKeys = [
    "summary",
    "query",
    "path",
    "file_path",
    "command",
    "pattern",
    "url",
    "title",
    "name",
    "id",
  ];

  for (const key of candidateKeys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  return null;
};

export const basename = (path: string): string => {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
};

export const hostnameOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** Gmail-style: time today, "Mar 4" this year, "Mar 4, 2024" otherwise. */
export const formatDate = (date: Date, now: Date = new Date()): string => {
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
};

export const countLines = (text: string): number => {
  if (text.length === 0) return 0;
  const trimmed = text.endsWith("\n") ? text.slice(0, -1) : text;
  return trimmed.split("\n").length;
};

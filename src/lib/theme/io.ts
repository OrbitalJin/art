import {
  THEME_TOKEN_KEYS,
  type PaletteMode,
  type Theme,
  type ThemeTokens,
} from "./types";

/** Marker so an imported file can identify itself as an Art theme. */
export const THEME_FILE_FORMAT = "art-theme";

/** Bump when the file shape changes; older files are migrated on import. */
export const THEME_FILE_VERSION = 1;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const supportsColor = (value: string): boolean => {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
    return true;
  }
  return CSS.supports("color", value);
};

/**
 * Read a complete token set. Every token is required: the exported file is the
 * template, so a partial palette is a mistake worth reporting instead of
 * silently blending in the default theme's colors.
 */
function readTokens(input: unknown, mode: PaletteMode): ThemeTokens {
  if (!isRecord(input)) {
    throw new Error(`A theme needs a “${mode}” color set.`);
  }

  const tokens = {} as ThemeTokens;
  const missing: string[] = [];

  for (const key of THEME_TOKEN_KEYS) {
    const value = input[key];
    if (value === undefined) {
      missing.push(key);
      continue;
    }
    if (typeof value !== "string") {
      throw new Error(`“${key}” in the ${mode} palette must be a color string.`);
    }

    const trimmed = value.trim();
    if (!trimmed || !supportsColor(trimmed)) {
      throw new Error(
        `“${key}” in the ${mode} palette is not a valid color.`,
      );
    }
    // Imported palettes are data, not stylesheet code. Var references would
    // resolve against the app's own tokens and make the palette unpredictable.
    if (/var\(|url\(/i.test(trimmed)) {
      throw new Error(
        `“${key}” in the ${mode} palette cannot use var() or url().`,
      );
    }

    tokens[key] = trimmed;
  }

  if (missing.length > 0) {
    throw new Error(
      `The ${mode} palette is missing ${missing.join(", ")}.`,
    );
  }

  return tokens;
}

/**
 * Check the file's marker and version before reading tokens. Files without a
 * `format` are accepted only when they carry a `version`, which keeps themes
 * exported before the marker existed importable while still rejecting random
 * JSON.
 */
function assertThemeFile(data: Record<string, unknown>): void {
  if (data.format !== undefined && data.format !== THEME_FILE_FORMAT) {
    throw new Error("That JSON is not an Art theme.");
  }

  if (data.version === undefined) {
    if (data.format !== THEME_FILE_FORMAT) {
      throw new Error(
        "That JSON is not an Art theme. It needs a “format” or “version” field.",
      );
    }
    return;
  }

  if (
    typeof data.version !== "number" ||
    !Number.isInteger(data.version) ||
    data.version < 1
  ) {
    throw new Error("That theme has an invalid version number.");
  }

  if (data.version > THEME_FILE_VERSION) {
    throw new Error(
      "That theme was exported by a newer version of Art. Update the app to import it.",
    );
  }
}

/** Parse an exported Art theme file. */
export function parseThemeJson(
  json: string,
  fallbackName = "Imported theme",
): Theme {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("That theme is not valid JSON.");
  }

  if (!isRecord(data)) {
    throw new Error("A theme file must contain a JSON object.");
  }

  assertThemeFile(data);

  const light = readTokens(data.light, "light");
  const dark = readTokens(data.dark, "dark");

  const name =
    typeof data.name === "string" && data.name.trim()
      ? data.name.trim()
      : fallbackName;
  const description =
    typeof data.description === "string" && data.description.trim()
      ? data.description.trim()
      : undefined;
  const author =
    typeof data.author === "string" && data.author.trim()
      ? data.author.trim()
      : undefined;

  return { id: "", name, description, author, light, dark };
}

/** The file format produced by “Export”. */
export function exportThemeJson(theme: Theme): string {
  return JSON.stringify(
    {
      format: THEME_FILE_FORMAT,
      version: THEME_FILE_VERSION,
      name: theme.name,
      description: theme.description,
      author: theme.author,
      light: theme.light,
      dark: theme.dark,
    },
    null,
    2,
  );
}

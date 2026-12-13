import { DEFAULT_THEME } from "./builtin";
import { THEME_TOKEN_KEYS, type Theme, type ThemeTokens } from "./types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const supportsColor = (value: string): boolean => {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
    return true;
  }
  return CSS.supports("color", value);
};

/**
 * Read a token set, filling any omitted token from `fallback`. Returns null
 * when a provided value is not a CSS color, so imports never introduce a
 * palette the browser cannot render.
 */
export function readTokens(
  input: unknown,
  fallback: ThemeTokens,
): ThemeTokens | null {
  if (!isRecord(input)) return null;

  const tokens: ThemeTokens = { ...fallback };

  for (const key of THEME_TOKEN_KEYS) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== "string") return null;

    const trimmed = value.trim();
    if (!trimmed || !supportsColor(trimmed)) return null;
    // Imported palettes are data, not stylesheet code. Var references would
    // resolve against the app's own tokens and make the palette unpredictable.
    if (/var\(|url\(/i.test(trimmed)) return null;

    tokens[key] = trimmed;
  }

  return tokens;
}

interface CssBlock {
  selector: string;
  declarations: Record<string, string>;
}

function readCssBlocks(css: string): CssBlock[] {
  const blocks: CssBlock[] = [];
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].trim();
    const declarations: Record<string, string> = {};

    for (const declaration of match[2].split(";")) {
      const separator = declaration.indexOf(":");
      if (separator === -1) continue;

      const name = declaration.slice(0, separator).trim();
      const value = declaration.slice(separator + 1).trim();
      if (name.startsWith("--") && value) {
        declarations[name.slice(2)] = value;
      }
    }

    if (Object.keys(declarations).length > 0) {
      blocks.push({ selector, declarations });
    }
  }

  return blocks;
}

/** Parse the shadcn/tweakcn CSS export shape into a theme. */
export function parseThemeCss(
  css: string,
  fallbackName = "Imported theme",
): Theme {
  const blocks = readCssBlocks(css).filter(
    (block) => block.declarations.background || block.declarations.foreground,
  );

  const light = blocks.find((block) => !block.selector.includes(".dark"));
  const dark = blocks.find((block) => block.selector.includes(".dark"));

  if (!light || !dark) {
    throw new Error(
      "CSS imports need a light block (:root) and a dark block (.dark).",
    );
  }

  const lightTokens = readTokens(light.declarations, DEFAULT_THEME.light);
  const darkTokens = readTokens(dark.declarations, DEFAULT_THEME.dark);

  if (!lightTokens || !darkTokens) {
    throw new Error("The CSS contains a value that is not a valid color.");
  }

  return {
    id: "",
    name: fallbackName,
    light: lightTokens,
    dark: darkTokens,
  };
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
    throw new Error("That file is not valid JSON.");
  }

  if (!isRecord(data)) {
    throw new Error("A theme file must contain a JSON object.");
  }

  const light = readTokens(data.light, DEFAULT_THEME.light);
  const dark = readTokens(data.dark, DEFAULT_THEME.dark);

  if (!light || !dark) {
    throw new Error("Theme JSON needs light and dark token sets.");
  }

  const name =
    typeof data.name === "string" && data.name.trim()
      ? data.name.trim()
      : fallbackName;

  return {
    id: "",
    name,
    description:
      typeof data.description === "string" ? data.description : undefined,
    light,
    dark,
  };
}

/** Accept either a JSON theme or tweakcn/shadcn CSS in the same box. */
export function parseThemeSource(
  source: string,
  fallbackName = "Imported theme",
): Theme {
  const trimmed = source.trim();
  if (!trimmed) throw new Error("Nothing to import.");
  return trimmed.startsWith("{")
    ? parseThemeJson(trimmed, fallbackName)
    : parseThemeCss(trimmed, fallbackName);
}

/** The file format produced by "Export". */
export function exportThemeJson(theme: Theme): string {
  return JSON.stringify(
    {
      version: 1,
      name: theme.name,
      description: theme.description,
      light: theme.light,
      dark: theme.dark,
    },
    null,
    2,
  );
}

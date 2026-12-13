import type { Theme, ThemeMode } from "./types";
import { THEME_TOKEN_KEYS } from "./types";

const STYLE_PREFIX = "art-theme-css-";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Render a theme as the two CSS blocks the app needs: one for the light
 * palette, one for the dark palette. Mode switching stays pure CSS because
 * the `.dark` class on <html> does the choosing.
 */
export function themeToCss(theme: Theme): string {
  const id = theme.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  const block = (
    tokens: Theme["light"],
    selector: string,
    scheme: "light" | "dark",
  ) => {
    const declarations = THEME_TOKEN_KEYS.map(
      (token) => `  --${token}: ${tokens[token]};`,
    ).join("\n");

    return `${selector} {\n  color-scheme: ${scheme};\n${declarations}\n}`;
  };

  return [
    block(theme.light, `:root[data-theme="${id}"]`, "light"),
    block(theme.dark, `.dark:root[data-theme="${id}"]`, "dark"),
  ].join("\n\n");
}

// A theme's CSS is generated once. Switching between built-ins then costs one
// attribute change instead of re-parsing a stylesheet mid-interaction.
const cssByTheme = new WeakMap<Theme, string>();
const cssById = new Map<string, string>();

function cssFor(theme: Theme): string {
  const cached = cssByTheme.get(theme);
  if (cached) return cached;

  const css = themeToCss(theme);
  cssByTheme.set(theme, css);
  return css;
}

let switchingFrame = 0;

function ensureThemeStyle(theme: Theme): void {
  const styleId = `${STYLE_PREFIX}${theme.id}`;
  const css = cssFor(theme);

  let style = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = styleId;
    style.dataset.themeCss = theme.id;
    style.textContent = css;
    document.head.append(style);
  } else if (cssById.get(theme.id) !== css) {
    // The same theme was edited; refresh its rules in place.
    style.textContent = css;
  }

  cssById.set(theme.id, css);
}

/**
 * Parse every built-in palette once at startup so the first click on any of
 * them is an attribute flip rather than a stylesheet parse.
 */
export function preloadThemeStyles(themes: Theme[]): void {
  for (const theme of themes) ensureThemeStyle(theme);
}

/**
 * Activate a theme. Each theme owns a style element so the browser can keep
 * the parsed rules; only `data-theme` changes on the common path. Transitions
 * are muted for one paint so the whole UI snaps to the new palette instead of
 * cross-fading every token-bearing element.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  const cssChanged = cssById.get(theme.id) !== cssFor(theme);
  const alreadyActive = root.dataset.theme === theme.id;

  ensureThemeStyle(theme);

  if (alreadyActive && !cssChanged) return;

  root.classList.add("theme-switching");
  root.dataset.theme = theme.id;

  if (switchingFrame) cancelAnimationFrame(switchingFrame);
  switchingFrame = requestAnimationFrame(() => {
    switchingFrame = requestAnimationFrame(() => {
      switchingFrame = 0;
      root.classList.remove("theme-switching");
    });
  });
}

export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return window.matchMedia(DARK_QUERY).matches;
}

/** Apply the light/dark class and native control scheme for a mode setting. */
export function applyMode(mode: ThemeMode): void {
  const root = document.documentElement;
  const dark = resolveIsDark(mode);
  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

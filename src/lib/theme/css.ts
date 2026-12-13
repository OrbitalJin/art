import type { Theme } from "./types";
import { THEME_TOKEN_KEYS } from "./types";

export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Render a theme as the two CSS blocks the app needs: one for the light
 * palette, one for the dark palette. Mode switching stays pure CSS because
 * the `.dark` class on <html> does the choosing.
 *
 * Built-ins are rendered to `styles/themes.generated.css` at build time, so
 * only user themes pass through here at runtime.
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
    block(theme.light, `[data-theme="${id}"]`, "light"),
    block(theme.dark, `.dark [data-theme="${id}"]`, "dark"),
  ].join("\n\n");
}

const USER_STYLE_ID = "art-user-themes";
const cssByTheme = new WeakMap<Theme, string>();
const userCss = new Map<string, string>();

function cssFor(theme: Theme): string {
  const cached = cssByTheme.get(theme);
  if (cached) return cached;

  const css = themeToCss(theme);
  cssByTheme.set(theme, css);
  return css;
}

/**
 * User themes are the only palettes not in the static stylesheet. They all go
 * into one style element, so switching among activated user themes is still an
 * attribute flip rather than a stylesheet swap.
 */
function ensureUserThemeCss(theme: Theme): void {
  if (theme.builtin) return;

  const css = cssFor(theme);
  if (userCss.get(theme.id) === css) return;

  userCss.set(theme.id, css);

  let style = document.getElementById(USER_STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = USER_STYLE_ID;
    document.head.append(style);
  }

  style.textContent = [...userCss.values()].join("\n\n");
}

/**
 * Activate a theme. The tokens are scoped to the app shell, so a palette
 * change never invalidates dialogs, menus, or toasts portaled to <body>.
 * Built-ins are already in the bundled CSS; only `data-theme` changes.
 */
export function applyTheme(theme: Theme): void {
  ensureUserThemeCss(theme);

  const shell = document.querySelector<HTMLElement>("[data-app-shell]");
  if (shell) shell.dataset.theme = theme.id;
}

export function resolveIsDark(mode: "light" | "dark" | "system"): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return window.matchMedia(DARK_QUERY).matches;
}

/** Apply the light/dark class and native control scheme for a mode setting. */
export function applyMode(mode: "light" | "dark" | "system"): void {
  const root = document.documentElement;
  const dark = resolveIsDark(mode);
  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

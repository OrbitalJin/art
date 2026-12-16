// Single source of truth for every keyboard shortcut in the app.
//
// `keys` feeds `useHotkey(...)`. `Mod` is the tanstack hotkeys token that maps
// to ⌘ on macOS and Ctrl elsewhere, so the same binding is native on every
// platform. `tokens` is the matching display form for `<Kbd>` hints and tooltips
// so labels can never drift from the actual binding.

import type { LogicalKey, RegisterableHotkey } from "@tanstack/react-hotkeys";

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);

export const MOD_TOKEN = isMac ? "⌘" : "Ctrl";
export const SHIFT_TOKEN = isMac ? "⇧" : "Shift";
export const ALT_TOKEN = isMac ? "⌥" : "Alt";

interface Shortcut {
  keys: RegisterableHotkey;
  tokens: readonly string[];
}

export const SHORTCUTS = {
  // Global / chrome
  commandPalette: { keys: "Mod+K", tokens: [MOD_TOKEN, "K"] },
  settings: { keys: "Mod+,", tokens: [MOD_TOKEN, ","] },
  sidebar: { keys: "Alt+S", tokens: [ALT_TOKEN, "S"] },
  rail: { keys: "Mod+.", tokens: [MOD_TOKEN, "."] },

  // Quick create: one binding, and the mounted page decides what it makes.
  newItem: { keys: "Mod+N", tokens: [MOD_TOKEN, "N"] },

  // Chat
  focusComposer: { keys: "Mod+/", tokens: [MOD_TOKEN, "/"] },
  jumpToMessage: { keys: "Mod+F", tokens: [MOD_TOKEN, "F"] },

  // Journal
  toggleEdit: { keys: "Mod+E", tokens: [MOD_TOKEN, "E"] },
  highlight: { keys: "Mod+H", tokens: [MOD_TOKEN, "H"] },
  zoomIn: { keys: "Mod+=", tokens: [MOD_TOKEN, "+"] },
  zoomInAlt: {
    keys: { key: "+", mod: true, shift: true },
    tokens: [MOD_TOKEN, SHIFT_TOKEN, "+"],
  },
  zoomOut: { keys: "Mod+-", tokens: [MOD_TOKEN, "−"] },
  zoomReset: { keys: "Mod+0", tokens: [MOD_TOKEN, "0"] },

  // Tasks
  toggleView: { keys: "Mod+Shift+B", tokens: [MOD_TOKEN, SHIFT_TOKEN, "B"] },
} as const satisfies Record<string, Shortcut>;

export type ShortcutId = keyof typeof SHORTCUTS;

export const shortcutKeys = (id: ShortcutId) => SHORTCUTS[id].keys;
export const shortcutTokens = (id: ShortcutId) => SHORTCUTS[id].tokens;
/** Plain-text form for `title`, e.g. "Ctrl+N". */
export const shortcutLabel = (id: ShortcutId) => SHORTCUTS[id].tokens.join("+");

/**
 * The `aria-keyshortcuts` form, e.g. "Control+N". Platform tokens are mapped to
 * the modifier names that attribute and screen readers expect.
 */
const ARIA_KEY: Record<string, string> = {
  [MOD_TOKEN]: isMac ? "Meta" : "Control",
  [SHIFT_TOKEN]: "Shift",
  [ALT_TOKEN]: "Alt",
};

export const shortcutAria = (id: ShortcutId) =>
  SHORTCUTS[id].tokens.map((token) => ARIA_KEY[token] ?? token).join("+");

/** Section navigation (Sessions / Journal / Tasks / Intervals → 1–4). */
export const sectionShortcut = (index: number): Shortcut => ({
  keys: { key: String(index) as LogicalKey, mod: true },
  tokens: [MOD_TOKEN, String(index)],
});

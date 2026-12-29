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
export const CTRL_TOKEN = isMac ? "⌃" : "Ctrl";

export type ShortcutGroup = "Global" | "Chat" | "Journal" | "Tasks";

interface Shortcut {
  /** Human description shown in shortcut lists. */
  label: string;
  group: ShortcutGroup;
  keys: RegisterableHotkey;
  tokens: readonly string[];
}

export const SHORTCUTS = {
  // Global / chrome
  commandPalette: {
    label: "Open command palette",
    group: "Global",
    keys: "Mod+K",
    tokens: [MOD_TOKEN, "K"],
  },
  settings: {
    label: "Open settings",
    group: "Global",
    keys: "Mod+,",
    tokens: [MOD_TOKEN, ","],
  },
  sidebar: {
    label: "Toggle sidebar",
    group: "Global",
    keys: "Alt+S",
    tokens: [ALT_TOKEN, "S"],
  },
  rail: {
    label: "Toggle rail",
    group: "Global",
    keys: "Mod+.",
    tokens: [MOD_TOKEN, "."],
  },
  playlistMenu: {
    label: "Open playlist",
    group: "Global",
    keys: "Alt+M",
    tokens: [ALT_TOKEN, "M"],
  },
  sideChat: {
    label: "Toggle side chat",
    group: "Global",
    keys: "Alt+C",
    tokens: [ALT_TOKEN, "C"],
  },
  memory: {
    label: "Open memory",
    group: "Global",
    keys: "Mod+M",
    tokens: [MOD_TOKEN, "M"],
  },

  // Quick create: one binding, and the mounted page decides what it makes.
  newItem: {
    label: "New item",
    group: "Global",
    keys: "Mod+N",
    tokens: [MOD_TOKEN, "N"],
  },

  // Chat
  focusComposer: {
    label: "Focus composer",
    group: "Chat",
    keys: "Mod+/",
    tokens: [MOD_TOKEN, "/"],
  },
  jumpToMessage: {
    label: "Jump to message",
    group: "Chat",
    keys: "Mod+F",
    tokens: [MOD_TOKEN, "F"],
  },

  // Journal
  toggleEdit: {
    label: "Toggle edit mode",
    group: "Journal",
    keys: "Mod+E",
    tokens: [MOD_TOKEN, "E"],
  },
  highlight: {
    label: "Highlight",
    group: "Journal",
    keys: "Mod+H",
    tokens: [MOD_TOKEN, "H"],
  },
  zoomIn: {
    label: "Zoom in",
    group: "Journal",
    keys: "Mod+=",
    tokens: [MOD_TOKEN, "+"],
  },
  zoomInAlt: {
    label: "Zoom in (alternate)",
    group: "Journal",
    keys: { key: "+", mod: true, shift: true },
    tokens: [MOD_TOKEN, SHIFT_TOKEN, "+"],
  },
  zoomOut: {
    label: "Zoom out",
    group: "Journal",
    keys: "Mod+-",
    tokens: [MOD_TOKEN, "−"],
  },
  zoomReset: {
    label: "Reset zoom",
    group: "Journal",
    keys: "Mod+0",
    tokens: [MOD_TOKEN, "0"],
  },

  // Tasks
  toggleView: {
    label: "Toggle tasks view",
    group: "Tasks",
    keys: "Mod+Shift+B",
    tokens: [MOD_TOKEN, SHIFT_TOKEN, "B"],
  },
} as const satisfies Record<string, Shortcut>;

export type ShortcutId = keyof typeof SHORTCUTS;

export interface ShortcutEntry {
  id: ShortcutId;
  label: string;
  group: ShortcutGroup;
  tokens: readonly string[];
}

/** Every registered shortcut, in declaration order, for shortcut lists. */
export const SHORTCUT_LIST: readonly ShortcutEntry[] = (
  Object.entries(SHORTCUTS) as [ShortcutId, Shortcut][]
).map(([id, { label, group, tokens }]) => ({ id, label, group, tokens }));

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
  [CTRL_TOKEN]: "Control",
};

export const shortcutAria = (id: ShortcutId) =>
  SHORTCUTS[id].tokens.map((token) => ARIA_KEY[token] ?? token).join("+");

/** Section navigation (Sessions / Journal / Tasks / Intervals → 1–4). */
export const sectionShortcut = (index: number): Pick<Shortcut, "keys" | "tokens"> => ({
  keys: { key: String(index) as LogicalKey, mod: true },
  tokens: [MOD_TOKEN, String(index)],
});

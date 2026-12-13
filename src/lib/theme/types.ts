/**
 * Every color token a theme carries. The keys map 1:1 to the CSS custom
 * properties of the same name, so generated theme CSS needs no lookup table.
 */
export const THEME_TOKEN_KEYS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
] as const;

export type ThemeTokenKey = (typeof THEME_TOKEN_KEYS)[number];

export type ThemeTokens = Record<ThemeTokenKey, string>;

/** The app's color mode; `system` follows the OS. */
export type ThemeMode = "light" | "dark" | "system";

/** A single palette variant inside a theme. */
export type PaletteMode = "light" | "dark";

/**
 * A theme is a name plus a light and a dark token set. Built-ins are compiled
 * in; user themes live in the theme store and can be edited or deleted.
 */
export interface Theme {
  id: string;
  name: string;
  description?: string;
  author?: string;
  builtin?: boolean;
  light: ThemeTokens;
  dark: ThemeTokens;
}

export const THEME_TOKEN_LABELS: Record<ThemeTokenKey, string> = {
  background: "Background",
  foreground: "Text",
  card: "Card",
  "card-foreground": "On card",
  popover: "Popover",
  "popover-foreground": "On popover",
  primary: "Accent",
  "primary-foreground": "On accent",
  secondary: "Secondary",
  "secondary-foreground": "On secondary",
  muted: "Muted",
  "muted-foreground": "Muted text",
  accent: "Accent surface",
  "accent-foreground": "On accent surface",
  destructive: "Destructive",
  "destructive-foreground": "On destructive",
  border: "Border",
  input: "Input",
  ring: "Focus ring",
};

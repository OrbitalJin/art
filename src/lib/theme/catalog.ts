import { BUILTIN_THEMES, DEFAULT_THEME_ID } from "./builtin";
import type { Theme } from "./types";

/** All themes the app knows about: user themes first, then built-ins. */
export function allThemes(userThemes: Theme[]): Theme[] {
  return [...userThemes, ...BUILTIN_THEMES];
}

export function findTheme(id: string, userThemes: Theme[]): Theme | null {
  return (
    userThemes.find((theme) => theme.id === id) ??
    BUILTIN_THEMES.find((theme) => theme.id === id) ??
    null
  );
}

export function resolveTheme(id: string, userThemes: Theme[]): Theme {
  return findTheme(id, userThemes) ?? BUILTIN_THEMES.find(
    (theme) => theme.id === DEFAULT_THEME_ID,
  )!;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * User themes always live under the `custom-` namespace so they can never
 * collide with a built-in id, no matter what they are called.
 */
export function uniqueThemeId(name: string, existing: Theme[]): string {
  const base = `custom-${slugify(name) || "theme"}`;
  if (!existing.some((theme) => theme.id === base)) return base;
  let suffix = 2;
  while (existing.some((theme) => theme.id === `${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function uniqueThemeName(name: string, existing: Theme[]): string {
  const base = name.trim() || "Untitled theme";
  if (!existing.some((theme) => theme.name === base)) return base;
  let suffix = 2;
  while (existing.some((theme) => theme.name === `${base} ${suffix}`)) {
    suffix += 1;
  }
  return `${base} ${suffix}`;
}

/** Copy a theme into a new, editable user theme. */
export function duplicateTheme(theme: Theme, existing: Theme[]): Theme {
  const name = uniqueThemeName(`${theme.name} copy`, existing);
  return {
    id: uniqueThemeId(name, existing),
    name,
    description: theme.description,
    light: { ...theme.light },
    dark: { ...theme.dark },
  };
}

/** A blank-ish starting point for "Create theme": the current palette, renamed. */
export function newThemeDraft(base: Theme, existing: Theme[]): Theme {
  const name = uniqueThemeName("My theme", existing);
  return {
    id: uniqueThemeId(name, existing),
    name,
    light: { ...base.light },
    dark: { ...base.dark },
  };
}

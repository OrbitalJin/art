import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { BUILTIN_THEMES, DEFAULT_THEME_ID } from "@/lib/theme/builtin";
import { allThemes, uniqueThemeId, uniqueThemeName } from "@/lib/theme/catalog";
import {
  THEME_TOKEN_KEYS,
  type Theme,
  type ThemeMode,
  type ThemeTokens,
} from "@/lib/theme/types";

const STORAGE_KEY = "art-themes";
const LEGACY_MODE_KEY = "vite-ui-theme-mode";
const LEGACY_COLOR_KEY = "vite-ui-theme-color";

const LEGACY_IDS: Record<string, string> = {
  "mocha mousse": "mocha-mousse",
  "amethyst haze": "amethyst-haze",
  "cosmic night": "cosmic-night",
  "midnight bloom": "midnight-bloom",
  "pastel dreams": "pastel-dreams",
  "violet bloom": "violet-bloom",
  "quantum rose": "quantum-rose",
  "flutter shy": "flutter-shy",
  "sunny sprout": "sunny-sprout",
  "dark matter": "dark-matter",
  "claude plus": "claude-plus",
  notebook: "notebook",
  terminal: "terminal",
  "t3 chat": "t3-chat",
  vercel: "vercel",
  claude: "claude",
  aero: "aero",
  pony: "pony",
  zen: "zen",
};

/** Convert the old localStorage keys to the persisted store shape once. */
function migrateLegacySelection(): void {
  if (typeof localStorage === "undefined") return;

  try {
    if (localStorage.getItem(STORAGE_KEY)) return;

    const legacyMode = localStorage.getItem(LEGACY_MODE_KEY);
    const legacyColor = localStorage.getItem(LEGACY_COLOR_KEY);

    const mode: ThemeMode =
      legacyMode === "light" || legacyMode === "dark" || legacyMode === "system"
        ? legacyMode
        : "system";

    const activeId = legacyColor
      ? (LEGACY_IDS[legacyColor] ??
        LEGACY_IDS[legacyColor.replace(/\s+/g, "-")] ??
        DEFAULT_THEME_ID)
      : DEFAULT_THEME_ID;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { mode, activeId, userThemes: [] }, version: 1 }),
    );
    localStorage.removeItem(LEGACY_MODE_KEY);
    localStorage.removeItem(LEGACY_COLOR_KEY);
  } catch {
    // A locked-down webview store just means no migration; defaults still work.
  }
}

migrateLegacySelection();

interface ThemeState {
  mode: ThemeMode;
  activeId: string;
  userThemes: Theme[];

  setMode: (mode: ThemeMode) => void;
  setActiveTheme: (id: string) => void;
  saveTheme: (theme: Theme) => void;
  importTheme: (theme: Theme) => void;
  deleteTheme: (id: string) => void;
  resetThemes: () => void;
}

const initialState = {
  mode: "system" as ThemeMode,
  activeId: DEFAULT_THEME_ID,
  userThemes: [] as Theme[],
};

const hasTokens = (value: unknown): value is ThemeTokens =>
  typeof value === "object" &&
  value !== null &&
  THEME_TOKEN_KEYS.every(
    (key) => typeof (value as Record<string, unknown>)[key] === "string",
  );

const isStoredTheme = (value: unknown): value is Theme => {
  if (typeof value !== "object" || value === null) return false;
  const theme = value as Partial<Theme>;
  return (
    typeof theme.id === "string" &&
    typeof theme.name === "string" &&
    hasTokens(theme.light) &&
    hasTokens(theme.dark)
  );
};

const isMode = (value: unknown): value is ThemeMode =>
  value === "light" || value === "dark" || value === "system";

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      ...initialState,
      setMode: (mode) => set({ mode }),
      setActiveTheme: (id) =>
        set((state) =>
          state.activeId === id ? state : { activeId: id },
        ),
      saveTheme: (theme) =>
        set((state) => {
          const ids = allThemes(state.userThemes);
          const id = theme.id.startsWith("custom-")
            ? theme.id
            : uniqueThemeId(theme.name, ids);

          const saved: Theme = { ...theme, id, builtin: false };
          const exists = state.userThemes.some((entry) => entry.id === id);

          return {
            userThemes: exists
              ? state.userThemes.map((entry) => (entry.id === id ? saved : entry))
              : [...state.userThemes, saved],
            activeId: id,
          };
        }),
      importTheme: (theme) =>
        set((state) => {
          const name = uniqueThemeName(theme.name, allThemes(state.userThemes));
          const id = uniqueThemeId(name, allThemes(state.userThemes));
          const saved: Theme = { ...theme, id, name, builtin: false };
          return {
            userThemes: [...state.userThemes, saved],
            activeId: id,
          };
        }),
      deleteTheme: (id) =>
        set((state) => {
          if (BUILTIN_THEMES.some((theme) => theme.id === id)) return state;
          return {
            userThemes: state.userThemes.filter((theme) => theme.id !== id),
            activeId: state.activeId === id ? DEFAULT_THEME_ID : state.activeId,
          };
        }),
      resetThemes: () => set(initialState),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ mode, activeId, userThemes }) => ({
        mode,
        activeId,
        userThemes,
      }),
      merge: (persisted, current) => {
        const stored = persisted as
          | {
              mode?: unknown;
              activeId?: unknown;
              userThemes?: unknown;
            }
          | undefined;

        if (!stored) return current;

        const userThemes = Array.isArray(stored.userThemes)
          ? stored.userThemes.filter(isStoredTheme)
          : [];

        const activeId =
          typeof stored.activeId === "string" &&
          allThemes(userThemes).some((theme) => theme.id === stored.activeId)
            ? stored.activeId
            : DEFAULT_THEME_ID;

        return {
          ...current,
          mode: isMode(stored.mode) ? stored.mode : "system",
          activeId,
          userThemes,
        };
      },
    },
  ),
);

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from "react";
import { applyMode, applyTheme, DARK_QUERY, preloadThemeStyles } from "@/lib/theme/css";
import { BUILTIN_THEMES } from "@/lib/theme/builtin";
import { allThemes, resolveTheme } from "@/lib/theme/catalog";
import type { Theme } from "@/lib/theme/types";
import { useThemeStore } from "@/lib/store/use-theme-store";

/**
 * The active palette and mode are applied to <html> as a side effect. Keeping
 * the store outside React means the app can paint the right theme before the
 * first render (see `initializeTheme` in main.tsx).
 */
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const activeTheme = useActiveTheme();
  const mode = useThemeStore((state) => state.mode);

  useLayoutEffect(() => {
    applyTheme(activeTheme);
  }, [activeTheme]);

  useLayoutEffect(() => {
    applyMode(mode);
  }, [mode]);

  // System mode has to react to the OS switching, not just the initial query.
  useEffect(() => {
    if (mode !== "system") return;

    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => applyMode("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [mode]);

  return <>{children}</>;
};

export const useActiveTheme = (): Theme => {
  const activeId = useThemeStore((state) => state.activeId);
  const userThemes = useThemeStore((state) => state.userThemes);

  return useMemo(
    () => resolveTheme(activeId, userThemes),
    [activeId, userThemes],
  );
};

export const useTheme = () => {
  const mode = useThemeStore((state) => state.mode);
  const activeId = useThemeStore((state) => state.activeId);
  const userThemes = useThemeStore((state) => state.userThemes);
  const setMode = useThemeStore((state) => state.setMode);
  const setActiveTheme = useThemeStore((state) => state.setActiveTheme);
  const saveTheme = useThemeStore((state) => state.saveTheme);
  const importTheme = useThemeStore((state) => state.importTheme);
  const deleteTheme = useThemeStore((state) => state.deleteTheme);
  const resetThemes = useThemeStore((state) => state.resetThemes);

  const themes = useMemo(() => allThemes(userThemes), [userThemes]);
  const activeTheme = useMemo(
    () => resolveTheme(activeId, userThemes),
    [activeId, userThemes],
  );

  return {
    mode,
    setMode,
    themeId: activeId,
    setThemeId: setActiveTheme,
    activeTheme,
    themes,
    userThemes,
    saveTheme,
    importTheme,
    deleteTheme,
    resetThemes,
  };
};

/** Paint the persisted theme synchronously before React's first render. */
export function initializeTheme(): void {
  // Drop the single-style element from the pre-data theme system if HMR left
  // one behind; production reloads never create it.
  document.getElementById("art-theme")?.remove();

  preloadThemeStyles(BUILTIN_THEMES);

  const { activeId, userThemes, mode } = useThemeStore.getState();
  applyTheme(resolveTheme(activeId, userThemes));
  applyMode(mode);
}

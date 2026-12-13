import {
  useEffect,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from "react";
import { applyMode, applyTheme, DARK_QUERY } from "@/lib/theme/css";
import { resolveTheme } from "@/lib/theme/catalog";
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

/** Only the mode, so mode-independent consumers don't re-render on a palette change. */
export const useThemeMode = () => useThemeStore((state) => state.mode);

/** Apply the persisted palette and mode before React's first render. */
export function initializeTheme(): void {
  // Drop style elements from earlier theme iterations if HMR left them.
  document.getElementById("art-theme")?.remove();
  document
    .querySelectorAll('style[data-theme-css]')
    .forEach((element) => element.remove());

  const { activeId, userThemes, mode } = useThemeStore.getState();
  applyTheme(resolveTheme(activeId, userThemes));
  applyMode(mode);
}

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useHeldKeys, useHotkey } from "@tanstack/react-hotkeys";
import { useLocation } from "react-router-dom";
import { shortcutKeys } from "@/lib/shortcuts";

interface ChromeVisibility {
  /** Ctrl+G is held: floating chrome stays hidden even at its corner. */
  holding: boolean;
  /** The user wheeled down through content: hide until they wheel up. */
  scrollingDown: boolean;
}

const ChromeVisibilityContext = createContext<ChromeVisibility>({
  holding: false,
  scrollingDown: false,
});

/**
 * The shared part of hiding the floating chrome — the held shortcut and the
 * scroll direction. Each control still decides how its own corner peeks back,
 * because the pill and the sidebar toggle sit in opposite corners.
 */
export const ChromeProvider = ({ children }: { children: ReactNode }) => {
  const held = useHeldKeys();
  const holding =
    held.includes("Control") &&
    held.includes("G") &&
    !held.includes("Alt") &&
    !held.includes("Meta") &&
    !held.includes("Shift");

  // Swallow the chord so the webview can't treat Ctrl+G as find-next.
  useHotkey(shortcutKeys("hideChrome"), () => {}, {
    ignoreInputs: false,
    preventDefault: true,
  });

  const { pathname } = useLocation();
  const [scroll, setScroll] = useState<{ pathname: string; down: boolean }>({
    pathname,
    down: false,
  });

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      setScroll({ pathname, down: event.deltaY > 0 });
    };
    window.addEventListener("wheel", onWheel, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener("wheel", onWheel, { capture: true });
  }, [pathname]);

  // A route change starts fresh, so chrome never arrives hidden on a new page.
  const scrollingDown = scroll.pathname === pathname && scroll.down;

  return (
    <ChromeVisibilityContext.Provider value={{ holding, scrollingDown }}>
      {children}
    </ChromeVisibilityContext.Provider>
  );
};

export const useChromeVisibility = () => useContext(ChromeVisibilityContext);

import { createContext, useContext, useEffect, useState } from "react";

/** Every theme shipped in src/styles/themes. Order drives the settings list. */
export const THEME_COLORS = [
  "mocha mousse",
  "amethyst haze",
  "cosmic night",
  "midnight bloom",
  "pastel dreams",
  "violet bloom",
  "quantum rose",
  "flutter shy",
  "sunny sprout",
  "dark matter",
  "claude plus",
  "notebook",
  "terminal",
  "t3 chat",
  "vercel",
  "claude",
  "aero",
  "pony",
  "zen",
] as const;

export type ThemeMode = "dark" | "light" | "system";
export type ThemeColor = (typeof THEME_COLORS)[number];

type ThemeProviderProps = {
  children: React.ReactNode;
};

const MODE_STORAGE_KEY = "vite-ui-theme-mode";
const COLOR_STORAGE_KEY = "vite-ui-theme-color";

type ThemeProviderState = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  color: ThemeColor;
  setColor: (color: ThemeColor) => void;
};

const initialState: ThemeProviderState = {
  mode: "system",
  setMode: () => null,
  color: "zen",
  setColor: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  // State for Light/Dark Mode
  const [mode, setMode] = useState<ThemeMode>(
    () => (localStorage.getItem(MODE_STORAGE_KEY) as ThemeMode) || "system",
  );

  // State for Color Theme
  const [color, setColor] = useState<ThemeColor>(
    () => (localStorage.getItem(COLOR_STORAGE_KEY) as ThemeColor) || "zen",
  );

  // Effect 1: Handle Light/Dark Class
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");

    if (mode === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
        .matches
        ? "dark"
        : "light";
      root.classList.add(systemTheme);
      return;
    }

    root.classList.add(mode);
  }, [mode]);

  // Effect 2: Handle Data-Theme Attribute
  useEffect(() => {
    const root = window.document.documentElement;
    root.setAttribute("data-theme", color);
  }, [color]);

  const value = {
    mode,
    setMode: (mode: ThemeMode) => {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
      setMode(mode);
    },
    color,
    setColor: (color: ThemeColor) => {
      localStorage.setItem(COLOR_STORAGE_KEY, color);
      setColor(color);
    },
  };

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
};

export const useTheme = () => {
  return useContext(ThemeProviderContext);
};

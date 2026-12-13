import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type FontSize = "small" | "medium" | "large";
export type CornerRadius = "none" | "small" | "medium" | "large";

interface AppearanceState {
  fontSize: FontSize;
  cornerRadius: CornerRadius;
  reducedMotion: boolean;

  setFontSize: (size: FontSize) => void;
  setCornerRadius: (radius: CornerRadius) => void;
  setReducedMotion: (value: boolean) => void;
  reset: () => void;
}

type PersistedAppearance = Pick<
  AppearanceState,
  "fontSize" | "cornerRadius" | "reducedMotion"
>;

const initialState: PersistedAppearance = {
  fontSize: "medium",
  cornerRadius: "medium",
  reducedMotion: false,
};

/**
 * How the app looks, kept apart from the settings file so the values are read
 * synchronously and applied before the first paint.
 */
export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set) => ({
      ...initialState,
      setFontSize: (fontSize) => set({ fontSize }),
      setCornerRadius: (cornerRadius) => set({ cornerRadius }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      reset: () => set(initialState),
    }),
    {
      name: "art-appearance",
      storage: createJSONStorage<PersistedAppearance>(() => localStorage),
      partialize: ({ fontSize, cornerRadius, reducedMotion }) => ({
        fontSize,
        cornerRadius,
        reducedMotion,
      }),
    },
  ),
);

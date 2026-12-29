import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type FontSize = "small" | "medium" | "large";
export type CornerRadius = "none" | "small" | "medium" | "large";
export type FloatingPlayerPlacement = "off" | "icon" | "pill" | "corner";

interface AppearanceState {
  fontSize: FontSize;
  cornerRadius: CornerRadius;
  reducedMotion: boolean;
  /** Webview zoom: scales the whole app, fixed-px chrome included. */
  interfaceScale: number;
  /** Where the always-available music player lives. */
  floatingPlayerPlacement: FloatingPlayerPlacement;

  setFontSize: (size: FontSize) => void;
  setCornerRadius: (radius: CornerRadius) => void;
  setReducedMotion: (value: boolean) => void;
  setInterfaceScale: (scale: number) => void;
  setFloatingPlayerPlacement: (placement: FloatingPlayerPlacement) => void;
  reset: () => void;
}

type PersistedAppearance = Pick<
  AppearanceState,
  | "fontSize"
  | "cornerRadius"
  | "reducedMotion"
  | "interfaceScale"
  | "floatingPlayerPlacement"
>;

const initialState: PersistedAppearance = {
  fontSize: "medium",
  cornerRadius: "medium",
  reducedMotion: false,
  interfaceScale: 1,
  floatingPlayerPlacement: "pill",
};

const isFloatingPlayerPlacement = (
  value: unknown,
): value is FloatingPlayerPlacement =>
  value === "off" ||
  value === "icon" ||
  value === "pill" ||
  value === "corner";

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
      setInterfaceScale: (interfaceScale) => set({ interfaceScale }),
      setFloatingPlayerPlacement: (floatingPlayerPlacement) =>
        set({ floatingPlayerPlacement }),
      reset: () => set(initialState),
    }),
    {
      name: "art-appearance",
      version: 1,
      storage: createJSONStorage<PersistedAppearance>(() => localStorage),
      partialize: ({
        fontSize,
        cornerRadius,
        reducedMotion,
        interfaceScale,
        floatingPlayerPlacement,
      }) => ({
        fontSize,
        cornerRadius,
        reducedMotion,
        interfaceScale,
        floatingPlayerPlacement,
      }),
      migrate: (persisted, version) => {
        const saved = {
          ...((persisted ?? {}) as Record<string, unknown>),
        };

        if (version < 1) {
          // v0 stored visibility as a boolean. A hidden player stays hidden;
          // a visible one adopts the now-playing pill.
          return {
            ...saved,
            floatingPlayerPlacement:
              saved.floatingPlayer === false ? "off" : "pill",
          } as PersistedAppearance;
        }

        return {
          ...saved,
          floatingPlayerPlacement: isFloatingPlayerPlacement(
            saved.floatingPlayerPlacement,
          )
            ? saved.floatingPlayerPlacement
            : initialState.floatingPlayerPlacement,
        } as PersistedAppearance;
      },
    },
  ),
);

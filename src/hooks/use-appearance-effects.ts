import {
  useAppearanceStore,
  type CornerRadius,
  type FontSize,
} from "@/lib/store/use-appearance-store";
import { applyInterfaceScale } from "@/lib/interface-scale";
import { useEffect, useLayoutEffect } from "react";

const RADIUS: Record<CornerRadius, string> = {
  none: "0rem",
  small: "0.25rem",
  medium: "0.5rem",
  large: "1rem",
};

/**
 * Text-only scale. The default sits at 16px because the whole-app size comes
 * from the interface scale (webview zoom), not from inflating the root.
 */
const FONT_SIZE: Record<FontSize, string> = {
  small: "14px",
  medium: "16px",
  large: "18px",
};

/**
 * The store reads localStorage synchronously, so one layout effect applies the
 * whole appearance before the first paint instead of after a hydration pass.
 */
export const useAppearanceEffects = () => {
  const fontSize = useAppearanceStore((state) => state.fontSize);
  const cornerRadius = useAppearanceStore((state) => state.cornerRadius);
  const reducedMotion = useAppearanceStore((state) => state.reducedMotion);
  const interfaceScale = useAppearanceStore((state) => state.interfaceScale);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--radius", RADIUS[cornerRadius]);
    root.classList.toggle("reduce-motion", reducedMotion);
    root.style.fontSize = FONT_SIZE[fontSize];
  }, [cornerRadius, reducedMotion, fontSize]);

  // Native zoom is async IPC, so it lands a frame after first paint the first
  // time; main.tsx applies the stored scale before rendering to avoid that.
  useEffect(() => {
    void applyInterfaceScale();
  }, [interfaceScale]);
};

import {
  useAppearanceStore,
  type CornerRadius,
  type FontSize,
} from "@/lib/store/use-appearance-store";
import { useLayoutEffect } from "react";

const RADIUS: Record<CornerRadius, string> = {
  none: "0rem",
  small: "0.25rem",
  medium: "0.5rem",
  large: "1rem",
};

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

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--radius", RADIUS[cornerRadius]);
    root.classList.toggle("reduce-motion", reducedMotion);
    root.style.fontSize = FONT_SIZE[fontSize];
  }, [cornerRadius, reducedMotion, fontSize]);
};

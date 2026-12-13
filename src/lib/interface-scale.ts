import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useAppearanceStore } from "@/lib/store/use-appearance-store";

/**
 * Native page zoom is the only lever that scales the *whole* app: rem-based
 * text and spacing grow with the root font size, but fixed-px chrome (panel
 * widths, hairlines, radii) only grows with the webview's zoom factor.
 *
 * A no-op outside Tauri so `bun dev` in a browser still renders.
 */
export const applyInterfaceScale = async () => {
  if (!isTauri()) return;
  const scale = useAppearanceStore.getState().interfaceScale;
  try {
    await getCurrentWebview().setZoom(scale);
  } catch (error) {
    console.warn("Could not apply the interface scale", error);
  }
};

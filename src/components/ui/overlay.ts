import { cn } from "@/lib/utils";

/**
 * Every floating overlay (sidebars, rails, menus) sits on this frosted glass:
 * a translucent card over a blurred backdrop. The blur is what keeps the page
 * behind an overlay out of focus; without it, text reads straight through the
 * translucent panel. The `-webkit-` prefix is required for backdrop-filter in
 * WebKitGTK (Tauri on Linux).
 */
export const overlaySurfaceClassName = cn(
  "border border-border/60 bg-card/85",
  "backdrop-blur-[2px] [-webkit-backdrop-filter:blur(2px)]",
);

/** Dimmed, blurred scrim painted behind an open sidebar or rail panel. */
export const overlayScrimClassName = cn(
  "bg-background/40",
  "backdrop-blur-[2px] [-webkit-backdrop-filter:blur(2px)]",
);

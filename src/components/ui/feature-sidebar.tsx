import React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { overlayScrimClassName, overlaySurfaceClassName } from "@/components/ui/overlay";
import { PanelLeftOpen } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ShortcutHint } from "@/components/ui/kbd";
import { SidebarRail } from "@/components/ui/sidebar";
import { useSidebarToggle } from "@/hooks/use-sidebar-toggle";
import { usePointerNearEdge } from "@/hooks/use-pointer-near-edge";
import { useChromeVisibility } from "@/contexts/chrome-context";
import { shortcutAria, shortcutLabel, shortcutTokens } from "@/lib/shortcuts";

/** How close to the top-left corner the pointer has to come to show the toggle. */
const REVEAL_SIZE = { width: 96, height: 96 };

const sidebarHint = shortcutLabel("sidebar");
const sidebarAria = shortcutAria("sidebar");

interface FeatureSidebarProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Fade the desktop toggle out until the pointer reaches the corner instead of
   * leaving it on screen. Used on pages whose own content occupies that corner;
   * everywhere else the toggle stays visible so the page never looks empty.
   */
  ghost?: boolean;
  children: React.ReactNode;
}

/**
 * The one sidebar shell every page uses.
 *
 * It renders its content a single time and lets CSS place it: a static panel on
 * wide screens, a drawer on narrow ones. Before, each page mounted the same
 * list twice (a static copy and a floating copy), so the list, its store
 * subscriptions, and any drag state all ran in duplicate.
 */
export const FeatureSidebar: React.FC<FeatureSidebarProps> = ({
  isOpen,
  onOpenChange,
  ghost = false,
  children,
}) => {
  useSidebarToggle(() => onOpenChange(!isOpen));

  const nearCorner = usePointerNearEdge({
    region: "top-left",
    ...REVEAL_SIZE,
  });
  const { holding, scrollingDown } = useChromeVisibility();

  // Ctrl+G hides the toggle outright; scrolling down tucks it away where the
  // page's content would collide, and the corner (or ghosting) peeks it back.
  const desktopConcealed =
    holding || (!nearCorner && (ghost || scrollingDown));

  // Closed, the desktop toggle floats over the page content in the corner the
  // panel would occupy. Ghosted, it stays invisible until the pointer comes
  // near, so it never covers the lane header or the first card.
  const desktopToggleClassName = desktopConcealed
    ? "pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100"
    : "opacity-70 hover:opacity-100";

  // Below lg the drawer has no edge rail, so the floating button is the only
  // affordance. Keep it out of the thread's way: closed, it stays invisible
  // until the pointer reaches the corner (the sidebar shortcut still works).
  const mobileToggleClassName =
    isOpen || holding
      ? "opacity-0 pointer-events-none scale-90"
      : nearCorner
        ? "opacity-70 hover:opacity-100"
        : "pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100";

  return (
    <>
      {/* Closed on wide screens, the panel's border is the window's own left
          edge, so pressing it anywhere along the height brings the panel back. */}
      {!isOpen ? (
        <div className="absolute inset-y-0 left-0 hidden w-0 lg:block">
          <SidebarRail
            side="left"
            state="collapsed"
            aria-label="Open sidebar"
            aria-keyshortcuts={sidebarAria}
            aria-expanded={false}
            title={`Open sidebar (${sidebarHint})`}
            onClick={() => onOpenChange(true)}
          />
        </div>
      ) : null}

      {!isOpen ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon"
                variant="outline"
                aria-keyshortcuts={sidebarAria}
                onClick={() => onOpenChange(true)}
                className={cn(
                  "absolute top-2 left-2 z-30 hidden lg:flex",
                  "border-border/70 shadow-sm backdrop-blur-xl",
                  "transition-opacity duration-200 ease-out",
                  "bg-card",
                  "hover:bg-accent",
                  desktopToggleClassName,
                )}
              />
            }
          >
            <PanelLeftOpen className="size-4" strokeWidth={1.75} />
            <span className="sr-only">Toggle Sidebar ({sidebarHint})</span>
          </TooltipTrigger>
          <TooltipContent side="right">
            <ShortcutHint tokens={shortcutTokens("sidebar")} />
          </TooltipContent>
        </Tooltip>
      ) : null}

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              aria-keyshortcuts={sidebarAria}
              onClick={() => onOpenChange(true)}
              className={cn(
                "lg:hidden absolute top-2 left-2 z-50",
                "bg-background shadow-sm transition-[transform,opacity] duration-300 backdrop-blur-2xl",
                mobileToggleClassName,
              )}
            />
          }
        >
          <PanelLeftOpen className="h-5 w-5" />
          <span className="sr-only">Open Sidebar ({sidebarHint})</span>
        </TooltipTrigger>
        <TooltipContent side="right">
          <ShortcutHint tokens={shortcutTokens("sidebar")} />
        </TooltipContent>
      </Tooltip>

      <div
        className={cn(
          "absolute inset-0 z-40 lg:hidden transition-[background-color,opacity] duration-500 ease-in-out",
          isOpen
            ? cn("opacity-100", overlayScrimClassName)
            : "bg-transparent opacity-0 pointer-events-none",
        )}
        onClick={() => onOpenChange(false)}
      />

      {/* One panel, placed by CSS: a drawer below lg, a static panel at lg.
          Closed on wide screens it leaves the flow entirely, matching the old
          zero-width rail. */}
      <aside
        aria-label="Sidebar"
        data-state={isOpen ? "expanded" : "collapsed"}
        className={cn(
          "group/sidebar relative z-50 flex flex-col",
          // drawer (narrow screens)
          "absolute top-2 bottom-2 left-2 w-[85%] max-w-[300px]",
          // Translucent panel + backdrop blur: frosted glass that hides the
          // page text behind it instead of letting it read through.
          "rounded-xl shadow-lg",
          overlaySurfaceClassName,
          "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
          isOpen
            ? "translate-x-0 opacity-100 scale-100"
            : "-translate-x-[120%] opacity-0 scale-85 pointer-events-none",
          // static panel (wide screens)
          "lg:static lg:left-auto lg:top-auto lg:right-auto lg:bottom-auto",
          "lg:m-2 lg:w-[300px] lg:min-w-[300px] lg:max-w-none",
          "lg:rounded-xl lg:border-border/70 lg:shadow-none",
          "lg:translate-x-0 lg:opacity-100 lg:scale-100 lg:pointer-events-auto",
          isOpen ? "lg:flex" : "lg:hidden",
        )}
      >
        <SidebarRail
          side="left"
          state="expanded"
          className="hidden lg:block"
          aria-label="Collapse sidebar"
          aria-keyshortcuts={sidebarAria}
          aria-expanded
          title={`Collapse sidebar (${sidebarHint})`}
          onClick={() => onOpenChange(false)}
        />
        {children}
      </aside>
    </>
  );
};

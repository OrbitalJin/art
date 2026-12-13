import React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PanelLeftOpen } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ShortcutHint } from "@/components/ui/kbd";
import { SHORTCUTS, shortcutTokens } from "@/lib/shortcuts";
import { SidebarRail } from "@/components/ui/sidebar";
import { usePointerNearCorner } from "@/hooks/use-pointer-near-corner";

/** How close to the top-left corner the pointer has to come to show the toggle. */
const REVEAL_SIZE = { width: 96, height: 96 };

const sidebarHint = SHORTCUTS.sidebar.tokens.join("+");

interface StaticSidebarProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Fade the toggle out until the pointer reaches the corner instead of
   * leaving it on screen. Used on pages whose own content occupies that
   * corner; everywhere else the toggle stays visible so the page never looks
   * empty.
   */
  ghost?: boolean;
  children: React.ReactNode;
}

export const StaticSidebar: React.FC<StaticSidebarProps> = ({
  isOpen,
  onOpenChange,
  ghost = false,
  children,
}) => {
  // Closed, the toggle floats over the page content in the corner the panel
  // would occupy. Ghosted, it stays invisible until the pointer comes near, so
  // it never covers the lane header or the first card.
  const nearCorner = usePointerNearCorner({
    corner: "top-left",
    ...REVEAL_SIZE,
  });

  const toggleVisibilityClassName = ghost
    ? nearCorner
      ? "opacity-70 hover:opacity-100"
      : "pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100"
    : "opacity-70 hover:opacity-100";

  if (!isOpen) {
    return (
      <>
        {/* The panel's border is its handle. Closed, that border is the
            window's own left edge, so pressing it anywhere along the height
            brings the panel back. */}
        <div className="absolute inset-y-0 left-0 hidden w-0 lg:block">
          <SidebarRail
            side="left"
            state="collapsed"
            aria-label={`Open sidebar (${sidebarHint})`}
            aria-expanded={false}
            title={`Open sidebar (${sidebarHint})`}
            onClick={() => onOpenChange(true)}
          />
        </div>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon"
                variant="outline"
                onClick={() => onOpenChange(true)}
                className={cn(
                  "absolute top-2 left-2 z-30 hidden lg:flex",
                  "border-border/70 shadow-sm backdrop-blur-xl",
                  "transition-opacity duration-200 ease-out",
                  "bg-[color-mix(in_oklab,var(--card)_74%,var(--background))]",
                  "hover:bg-[color-mix(in_oklab,var(--card)_88%,var(--background))]",
                  toggleVisibilityClassName,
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
      </>
    );
  }

  return (
    <aside
      className={cn(
        "group/sidebar relative hidden lg:flex w-[288px] min-w-[288px] flex-col m-2",
        "rounded-xl border border-border/70",
        "bg-[color-mix(in_oklab,var(--card)_74%,var(--background))]",
      )}
    >
      <SidebarRail
        side="left"
        state="expanded"
        aria-label={`Collapse sidebar (${sidebarHint})`}
        aria-expanded
        title={`Collapse sidebar (${sidebarHint})`}
        onClick={() => onOpenChange(false)}
      />
      {children}
    </aside>
  );
};

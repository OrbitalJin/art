import React, { useEffect, useState } from "react";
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

/** How close to the top-left corner the pointer has to come to show the toggle. */
const REVEAL_RADIUS = 96;

interface StaticSidebarProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export const StaticSidebar: React.FC<StaticSidebarProps> = ({
  isOpen,
  onOpenChange,
  children,
}) => {
  // Closed, the toggle floats over the page content in the corner the panel
  // would occupy. It stays invisible until the pointer comes near, so it never
  // covers the lane header or the first card.
  const [nearCorner, setNearCorner] = useState(false);

  useEffect(() => {
    if (isOpen) return;

    const onPointerMove = (event: PointerEvent) => {
      setNearCorner(
        event.clientX < REVEAL_RADIUS && event.clientY < REVEAL_RADIUS,
      );
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [isOpen]);

  if (!isOpen) {
    return (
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
                nearCorner
                  ? "opacity-70 hover:opacity-100"
                  : "pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100",
              )}
            />
          }
        >
          <PanelLeftOpen className="size-4" strokeWidth={1.75} />
          <span className="sr-only">Toggle Sidebar ({SHORTCUTS.sidebar.tokens.join("+")})</span>
        </TooltipTrigger>
        <TooltipContent side="right">
          <ShortcutHint tokens={shortcutTokens("sidebar")} />
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <aside
      className={cn(
        "group/sidebar hidden lg:flex w-[288px] min-w-[288px] flex-col m-2",
        "rounded-xl border border-border/70",
        "bg-[color-mix(in_oklab,var(--card)_74%,var(--background))]",
      )}
    >
      {children}
    </aside>
  );
};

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
import { useSidebarToggle } from "@/hooks/use-sidebar-toggle";
import { SHORTCUTS, shortcutTokens } from "@/lib/shortcuts";

interface FloatingSidebarProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export const FloatingSidebar: React.FC<FloatingSidebarProps> = ({
  isOpen,
  onOpenChange,
  children,
}) => {
  return (
    <>
      <SidebarToggle open={isOpen} onOpenChange={onOpenChange} />
      <div
        className={cn(
          "absolute inset-0 z-40 lg:hidden transition-[background-color,opacity] duration-500 ease-in-out",
          isOpen
            ? "bg-black/20 opacity-100"
            : "bg-transparent opacity-0 pointer-events-none",
        )}
        onClick={() => onOpenChange(false)}
      />

      <div
        className={cn(
          "absolute top-2 bottom-2 left-2 z-50 lg:hidden",
          "group/sidebar w-[85%] max-w-[288px] flex flex-col",
          "rounded-xl border bg-background shadow-lg",
          "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
          isOpen
            ? "translate-x-0 opacity-100 scale-100"
            : "-translate-x-[120%] opacity-0 scale-85",
        )}
      >
        {children}
      </div>
    </>
  );
};

const SidebarToggle: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ open, onOpenChange }) => {
  useSidebarToggle(() => onOpenChange(!open));

  return (
    <div className="lg:hidden absolute top-2 left-2 z-50">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              onClick={() => onOpenChange(true)}
              className={cn(
                "bg-background shadow-sm transition-[transform,opacity] duration-300 opacity-70",
                open && "opacity-0 pointer-events-none scale-90",
              )}
            />
          }
        >
          <PanelLeftOpen className="h-5 w-5" />
          <span className="sr-only">Open Sidebar ({SHORTCUTS.sidebar.tokens.join("+")})</span>
        </TooltipTrigger>
        <TooltipContent side="right">
          <ShortcutHint tokens={shortcutTokens("sidebar")} />
        </TooltipContent>
      </Tooltip>
    </div>
  );
};

import React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PanelLeftOpen } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

interface StaticSidebarProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export const StaticSidebar: React.FC<StaticSidebarProps> = ({
  isOpen,
  onOpenChange,
  children,
  className,
}) => {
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
                "hidden lg:flex bg-background/80 backdrop-blur m-2 opacity-70",
              )}
            />
          }
        >
          <PanelLeftOpen className="h-5 w-5" />
          <span className="sr-only">Toggle Sidebar (Alt+S)</span>
        </TooltipTrigger>
        <TooltipContent side="right">
          <KbdGroup>
            <Kbd>Alt</Kbd>
            <span>+</span>
            <Kbd>S</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col m-2",
        "rounded-xl border border-border/70",
        "bg-[color-mix(in_oklab,var(--card)_74%,var(--background))] backdrop-blur-xl",
        "transition-all duration-300 ease-in-out",
        isOpen ? "min-w-[240px] w-[240px]" : "w-0 border-0",
        className,
      )}
    >
      {children}
    </aside>
  );
};

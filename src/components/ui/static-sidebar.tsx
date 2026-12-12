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
}

export const StaticSidebar: React.FC<StaticSidebarProps> = ({
  isOpen,
  onOpenChange,
  children,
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
              className="hidden lg:flex bg-background m-2 opacity-70"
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
        "hidden lg:flex w-[288px] min-w-[288px] flex-col m-2",
        "rounded-xl border border-border/70",
        "bg-[color-mix(in_oklab,var(--card)_74%,var(--background))]",
      )}
    >
      {children}
    </aside>
  );
};

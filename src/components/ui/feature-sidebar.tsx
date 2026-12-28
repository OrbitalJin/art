import React from "react";
import { cn } from "@/lib/utils";
import { overlayScrimClassName } from "@/components/ui/overlay";

interface FeatureSidebarProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

/**
 * The full-height left column every page shares. On desktop it is an in-flow
 * flat card column owning the whole left edge (including the top-left corner);
 * closing it leaves the frame with no column at all, so the top bar spans the
 * window. Below lg it becomes a drawer over the workspace.
 */
export const FeatureSidebar: React.FC<FeatureSidebarProps> = ({
  isOpen,
  onOpenChange,
  children,
}) => {
  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 transition-opacity duration-150 lg:hidden",
          isOpen
            ? cn("opacity-100", overlayScrimClassName)
            : "pointer-events-none bg-transparent opacity-0",
        )}
        onClick={() => onOpenChange(false)}
      />

      <aside
        aria-label="Sidebar"
        data-state={isOpen ? "expanded" : "collapsed"}
        inert={!isOpen}
        className={cn(
          // Drawer below lg
          "fixed inset-y-0 left-0 z-50 flex w-[85%] max-w-[308px] flex-col overflow-hidden",
          "rounded-none border-r border-border bg-card transition-transform duration-150",
          isOpen ? "translate-x-0" : "-translate-x-full pointer-events-none",
          // In-flow full-height card column at lg and up
          "lg:relative lg:inset-auto lg:left-auto lg:z-auto lg:h-full lg:max-w-none lg:shrink-0",
          "lg:translate-x-0 lg:border-r lg:border-border lg:bg-card lg:pointer-events-auto",
          isOpen
            ? "lg:w-[308px]"
            : "lg:w-0 lg:border-r-0 lg:pointer-events-none",
        )}
      >
        <div className="flex h-full min-h-0 w-full flex-col overflow-hidden lg:w-[308px]">
          {children}
        </div>
      </aside>
    </>
  );
};

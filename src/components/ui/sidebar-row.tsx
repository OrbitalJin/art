import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { menuContentClassName } from "./sidebar-row-state";

const stopPropagation = (event: React.SyntheticEvent) => {
  event.stopPropagation();
};

/** The hover-revealed "..." button and popup of a sidebar row. */
export const SidebarMenu: React.FC<{
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}> = ({ label, open, onOpenChange, children }) => {
  const triggerClassName = cn(
    "size-6 shrink-0 rounded-md text-content-secondary opacity-0 transition-opacity duration-150",
    "group-hover:opacity-100 group-focus-within:opacity-100",
    "focus-visible:opacity-100 data-popup-open:opacity-100",
    "hover:bg-accent hover:text-accent-foreground",
  );

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={triggerClassName}
            onClick={stopPropagation}
          />
        }
      >
        <MoreHorizontal strokeWidth={1.75} className="size-4" />
        <span className="sr-only">{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={menuContentClassName}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * The trailing column of a row: the timestamp swaps with the menu when it is
 * open, and the menu stacks on the same grid cell.
 */
export const SidebarRowTrailing: React.FC<{
  timeLabel: string;
  active?: boolean;
  swapWithMenu: boolean;
  hidden: boolean;
  className?: string;
  children?: ReactNode;
}> = ({ timeLabel, active = false, swapWithMenu, hidden, className, children }) => (
  <div
    className={cn(
      "relative grid shrink-0 items-center justify-items-end",
      className,
    )}
    onClick={stopPropagation}
    onKeyDown={stopPropagation}
  >
    <span
      className={cn(
        "pointer-events-none col-start-1 row-start-1 font-mono text-xs tabular-nums",
        active ? "text-content-primary" : "text-content-tertiary",
        swapWithMenu && "group-hover:opacity-0 group-focus-within:opacity-0",
        hidden && "opacity-0",
      )}
    >
      {timeLabel}
    </span>
    {children}
  </div>
);

/** Inline title editor shared by the session and page rows. */
export const SidebarTitleInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  "aria-label": string;
  className?: string;
}> = ({ value, onChange, onSubmit, onCancel, className, ...props }) => {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") onSubmit();
    if (event.key === "Escape") onCancel();
  };

  return (
    <input
      type="text"
      value={value}
      autoFocus
      aria-label={props["aria-label"]}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onCancel}
      onKeyDown={handleKeyDown}
      className={cn(
        "h-6 min-w-0 flex-1 rounded-md border border-input bg-background px-1.5",
        "text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        className,
      )}
    />
  );
};

/** Row shell: focusable, keyboard-activatable, and click-through to open. */
export const SidebarRowFrame: React.FC<{
  active: boolean;
  canOpen: boolean;
  onOpen: () => void;
  className?: string;
  children: ReactNode;
}> = ({ active, canOpen, onOpen, className, children }) => {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      tabIndex={0}
      aria-current={active ? "page" : undefined}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      className={cn(
        "group relative flex w-full max-w-full min-w-0 overflow-hidden",
        "select-none outline-none transition-colors duration-150",
        "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
        canOpen ? "cursor-pointer" : "cursor-default",
        active ? "bg-accent text-foreground" : "text-content-secondary hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
};

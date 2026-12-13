import { useState, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const stopPropagation = (event: React.SyntheticEvent) => {
  event.stopPropagation();
};

const menuContentClassName = cn(
  "w-44 rounded-xl border-border/40 bg-popover/80 p-1",
  "shadow-lg shadow-black/10 backdrop-blur-2xl",
);

export const sidebarMenuItemClassName = "rounded-lg";

export const sidebarMenuDeleteClassName = cn(
  sidebarMenuItemClassName,
  "text-destructive focus:bg-destructive/10 focus:text-destructive",
);

/** Open state for a row's dropdown plus its delete confirmation. */
export const useSidebarMenu = (onOpenChange?: (open: boolean) => void) => {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  // Opens the confirm dialog after the menu has closed, so the two
  // popups never fight over focus.
  const selectDelete = () => {
    handleOpenChange(false);
    requestAnimationFrame(() => setConfirmOpen(true));
  };

  return { open, confirmOpen, setConfirmOpen, handleOpenChange, selectDelete };
};

/** The hover-revealed "..." button and popup of a sidebar row. */
export const SidebarMenu: React.FC<{
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}> = ({ label, open, onOpenChange, children }) => {
  const triggerClassName = cn(
    "size-6 rounded-md text-muted-foreground/70 opacity-0 transition-opacity duration-150",
    "group-hover:opacity-100 group-focus-within:opacity-100",
    "focus-visible:opacity-100 data-popup-open:opacity-100",
    "hover:bg-accent/60 hover:text-foreground",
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
 * The trailing column of a row: the timestamp fades out while the menu is
 * open, and the menu stacks on the same grid cell.
 */
export const SidebarRowTrailing: React.FC<{
  timeLabel: string;
  swapWithMenu: boolean;
  hidden: boolean;
  className?: string;
  children?: ReactNode;
}> = ({ timeLabel, swapWithMenu, hidden, className, children }) => (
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
        "pointer-events-none col-start-1 row-start-1",
        "font-mono text-[9.5px] tabular-nums text-muted-foreground/50",
        "transition-opacity duration-150",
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
        "h-6 min-w-0 flex-1 rounded-md bg-background/60 px-1.5",
        "text-foreground ring-1 ring-ring/40 outline-none",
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
        "focus-visible:ring-2 focus-visible:ring-ring/50",
        canOpen ? "cursor-pointer" : "cursor-default",
        active
          ? "bg-accent/50 text-foreground"
          : "text-foreground/70 hover:bg-accent/30 hover:text-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
};

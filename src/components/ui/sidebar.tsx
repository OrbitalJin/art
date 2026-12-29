import { useState, type ReactNode } from "react";
import {
  ChevronDown,
  Plus,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { shortcutAria, shortcutLabel, type ShortcutId } from "@/lib/shortcuts";

interface HeadProps {
  label: string;
  /** Replaces the plain title, e.g. with a scope switcher. */
  title?: ReactNode;
}

/**
 * The panel's 36px top row, aligned with the frame's top bar. Its border is a
 * single hard hairline under the card surface; the top bar's own toggle is the
 * only collapse control.
 */
export const SidebarHead: React.FC<HeadProps> = ({ label, title }) => (
  <header className="flex h-9 shrink-0 items-center border-b border-border bg-card px-2">
    {title ?? (
      <span className="min-w-0 truncate px-2 text-sm font-semibold text-foreground">
        {label}
      </span>
    )}
  </header>
);

interface SwitcherProps {
  icon: ReactNode;
  label: string;
  /** What the switcher changes, for the trigger's accessible name. */
  description: string;
  children: ReactNode;
}

/** The head's title as a dropdown: a mode or space, not a list item. */
export const SidebarSwitcher: React.FC<SwitcherProps> = ({
  icon,
  label,
  description,
  children,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={`${description}: ${label}`}
            className={cn(
              "flex h-8 min-w-0 max-w-[13.75rem] items-center gap-2 rounded-md px-2",
              "text-left outline-none transition-colors",
              "text-foreground hover:bg-accent hover:text-accent-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              open && "bg-accent text-accent-foreground",
            )}
          />
        }
      >
        <span className="flex size-4 shrink-0 items-center justify-center text-primary">
          {icon}
        </span>
        <span className="min-w-0 truncate text-sm font-semibold text-foreground">
          {label}
        </span>
        <ChevronDown
          strokeWidth={2}
          className={cn(
            "size-3 shrink-0 text-content-secondary transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        className="w-[13.5rem] rounded-xl border border-border bg-popover p-1 shadow-none"
      >
        <div className="flex flex-col">{children}</div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

interface SearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Omit to hide the create button; the page may own creation elsewhere. */
  onAdd?: () => void;
  addLabel?: string;
  /** The add button's shortcut: its hover title and its `aria-keyshortcuts`. */
  addShortcut?: ShortcutId;
  children?: ReactNode;
}

/** The flat 34px search row: clear, tag filter, and the one inline add share its trailing edge. */
export const SidebarSearch: React.FC<SearchProps> = ({
  value,
  onChange,
  placeholder,
  onAdd,
  addLabel,
  addShortcut,
  children,
}) => (
  <div className="shrink-0 px-2 py-2">
    <div className="flex h-8 items-center gap-2 rounded-md bg-muted pl-2 pr-1 transition-shadow focus-within:ring-2 focus-within:ring-ring/50">
      <span className="flex size-4 shrink-0 items-center justify-center">
        <Search
          strokeWidth={1.75}
          className="size-3.5 text-content-secondary"
        />
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent p-0 text-sm text-foreground outline-none placeholder:text-content-secondary"
        placeholder={placeholder}
      />
      {children}
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-content-secondary outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <X className="size-3" strokeWidth={1.75} />
        </button>
      ) : null}
      {onAdd ? (
        <button
          type="button"
          aria-label={addLabel}
          aria-keyshortcuts={addShortcut ? shortcutAria(addShortcut) : undefined}
          title={addShortcut ? shortcutLabel(addShortcut) : undefined}
          onClick={onAdd}
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-content-secondary outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <Plus className="size-3" strokeWidth={1.75} />
        </button>
      ) : null}
    </div>
  </div>
);

interface SectionProps {
  title: string;
  count: number;
  open?: boolean;
  setOpen?: (open: boolean) => void;
  icon?: LucideIcon;
  /** A header for a list that cannot fold: filtered results, pinned blocks. */
  static?: boolean;
  className?: string;
  children: ReactNode;
}

/** The panel's foot bar: every sidebar ends on the same 36px strip. */
export const sidebarFooterClassName =
  "flex h-9 shrink-0 items-center gap-2 border-t border-border bg-card px-4 text-xs text-content-secondary";

/** A flat natural-case group label with a mono count and a fold chevron. */
export const SidebarSection: React.FC<SectionProps> = ({
  title,
  count,
  open = true,
  setOpen,
  icon: Icon,
  static: isStatic = false,
  className,
  children,
}) => {
  const headClassName = cn(
    "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left",
    "text-sm font-medium text-content-secondary",
    !isStatic &&
      "outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
  );

  const head = (
    <>
      {Icon ? (
        <span className="flex size-4 shrink-0 items-center justify-center">
          <Icon strokeWidth={1.75} className="size-3" />
        </span>
      ) : null}
      <span className="flex min-w-0 items-center gap-1">
        <span className="truncate">{title}</span>
        {!isStatic ? (
          <ChevronDown
            strokeWidth={1.75}
            className={cn(
              "size-3 shrink-0 text-content-tertiary transition-transform duration-150",
              !open && "-rotate-90",
            )}
          />
        ) : null}
      </span>
      <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-content-tertiary">
        {count}
      </span>
    </>
  );

  return (
    <section className={cn("px-2 pb-2", className)}>
      {isStatic ? (
        <div className={headClassName}>{head}</div>
      ) : (
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${title}, ${count}`}
          onClick={() => setOpen?.(!open)}
          className={headClassName}
        >
          {head}
        </button>
      )}
      {isStatic || open ? (
        <div className="mt-2 flex flex-col gap-2">{children}</div>
      ) : null}
    </section>
  );
};

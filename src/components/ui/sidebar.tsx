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
 * The panel's 42px top row, aligned with the frame's top bar. Its border is a
 * single hard hairline under the card surface; the top bar's own toggle is the
 * only collapse control.
 */
export const SidebarHead: React.FC<HeadProps> = ({ label, title }) => (
  <header className="flex h-[2.625rem] shrink-0 items-center border-b border-border bg-card px-3">
    {title ?? (
      <span className="min-w-0 truncate text-xs font-semibold text-foreground">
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
              "-ml-2 flex h-[1.875rem] min-w-0 max-w-[13.75rem] items-center gap-1.5 rounded-md px-2",
              "text-left outline-none transition-colors",
              "text-foreground hover:bg-accent",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              open && "bg-accent",
            )}
          />
        }
      >
        <span className="flex size-3 shrink-0 items-center justify-center text-primary">
          {icon}
        </span>
        <span className="min-w-0 truncate text-xs font-semibold text-foreground">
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
  <div className="shrink-0 border-b border-border bg-background">
    <div className="flex h-[2.125rem] items-center gap-2 rounded-md pl-3 pr-2">
      <Search
        strokeWidth={1.75}
        className="size-3 shrink-0 text-content-secondary"
      />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent p-0 text-[0.6875rem] text-foreground outline-none placeholder:text-content-secondary"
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
  children: ReactNode;
}

/** The panel's foot bar: every sidebar ends on the same 36px strip. */
export const sidebarFooterClassName =
  "flex h-9 shrink-0 items-center gap-2 border-t border-border bg-card px-3 text-[0.59375rem] text-content-secondary";

/** A flat natural-case group label with a mono count. */
export const SidebarSection: React.FC<SectionProps> = ({
  title,
  count,
  open = true,
  setOpen,
  icon: Icon,
  static: isStatic = false,
  children,
}) => {
  const headClassName = cn(
    "flex min-h-7 w-full items-center gap-2 rounded-md px-3 pt-3 pb-1 text-left",
    "text-[0.59375rem] font-medium tracking-[0.01em] text-content-secondary",
  );

  const head = (
    <>
      {Icon ? (
        <span className="flex size-4 shrink-0 items-center justify-center">
          <Icon strokeWidth={1.75} className="size-3" />
        </span>
      ) : null}
      <span className="truncate">{title}</span>
      <span className="ml-auto font-mono text-[0.5625rem] tabular-nums text-content-tertiary">
        {count}
      </span>
    </>
  );

  return (
    <section className="pb-1">
      <div className="px-0 pt-1">
        {isStatic ? (
          <div className={headClassName}>{head}</div>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${title}, ${count}`}
            onClick={() => setOpen?.(!open)}
            className={cn(
              "outline-none transition-colors hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              headClassName,
            )}
          >
            {head}
          </button>
        )}
        {isStatic || open ? (
          <div className="flex flex-col gap-1 px-1.5">{children}</div>
        ) : null}
      </div>
    </section>
  );
};

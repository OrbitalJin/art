import { useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  Plus,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { SHORTCUTS } from "@/lib/shortcuts";

const searchClassName = cn(
  "flex h-[30px] items-center gap-2 rounded-[6px] px-2",
  "bg-foreground/[0.035] text-[11px] text-foreground/70",
  "transition-colors focus-within:bg-foreground/[0.055]",
);

interface HeadProps {
  label: string;
  /** Replaces the plain title, e.g. with a scope switcher. */
  title?: ReactNode;
  onClose?: () => void;
}

/** The title bar: the panel's page title and its collapse control. */
export const SidebarHead: React.FC<HeadProps> = ({ label, title, onClose }) => (
  <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border/70 pl-3 pr-1.5">
    {title ?? (
      <span className="min-w-0 truncate text-[13px] font-medium text-foreground/85">
        {label}
      </span>
    )}
    {onClose ? (
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Collapse sidebar"
        title={`Collapse sidebar (${SHORTCUTS.sidebar.tokens.join("+")})`}
        onClick={onClose}
        className="ml-auto text-muted-foreground/45 hover:text-foreground"
      >
        <PanelLeftClose className="size-4" strokeWidth={1.75} />
      </Button>
    ) : null}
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
              "-ml-2 flex h-7 min-w-0 max-w-[200px] items-center gap-1.5 rounded-full pl-2 pr-1.5",
              "outline-none transition-colors",
              "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              open && "bg-accent/60 text-foreground",
            )}
          />
        }
      >
        <span className="flex size-4 shrink-0 items-center justify-center text-primary">
          {icon}
        </span>
        <span className="min-w-0 truncate text-[13px] font-medium text-foreground/85">
          {label}
        </span>
        <ChevronDown
          strokeWidth={2}
          className={cn(
            "size-3 shrink-0 text-muted-foreground/40 transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className={cn(
          "w-56 rounded-2xl border border-border/40 bg-card p-1.5",
          "shadow-xl shadow-black/15 ring-1 ring-inset ring-foreground/5",
        )}
      >
        <div className="flex flex-col gap-0.5">{children}</div>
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
  children?: ReactNode;
}

/** The filled search row: create, clear, and any filter share its trailing edge. */
export const SidebarSearch: React.FC<SearchProps> = ({
  value,
  onChange,
  placeholder,
  onAdd,
  addLabel,
  children,
}) => (
  <div className={searchClassName}>
    <Search
      strokeWidth={1.75}
      className="size-3 shrink-0 text-muted-foreground/55"
    />
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={placeholder}
      className="min-w-0 flex-1 bg-transparent p-0 outline-none placeholder:text-muted-foreground/45"
      placeholder={placeholder}
    />
    {children}
    {value ? (
      <button
        type="button"
        aria-label="Clear search"
        onClick={() => onChange("")}
        className="shrink-0 rounded-sm text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <X className="size-3" strokeWidth={1.75} />
      </button>
    ) : null}
    {onAdd ? (
      <button
        type="button"
        aria-label={addLabel}
        title={addLabel}
        onClick={onAdd}
        className="flex size-5 shrink-0 items-center justify-center rounded-[4px] text-muted-foreground/60 outline-none transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Plus className="size-3" strokeWidth={1.75} />
      </button>
    ) : null}
  </div>
);

interface SectionProps {
  title: string;
  count: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  icon?: LucideIcon;
  children: ReactNode;
}

/** A hairline group header with a mono count, the rail's section grammar. */
export const SidebarSection: React.FC<SectionProps> = ({
  title,
  count,
  open,
  setOpen,
  icon: Icon,
  children,
}) => (
  <section className="border-t border-border/70 pb-1.5 pt-1">
    <div className="px-2">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${title}, ${count}`}
        onClick={() => setOpen(!open)}
        className={cn(
          "group/head flex h-7 w-full items-center gap-2 rounded-[5px] px-1.5 text-left outline-none",
          "text-foreground/70 transition-colors hover:text-foreground",
          "focus-visible:ring-2 focus-visible:ring-ring/50",
        )}
      >
        {Icon ? (
          <Icon
            strokeWidth={1.75}
            className="size-3 shrink-0 text-muted-foreground/70"
          />
        ) : null}
        <span className="text-[11.5px] font-medium">{title}</span>
        <span className="ml-auto font-mono text-[10.5px] tabular-nums text-muted-foreground/50">
          {count}
        </span>
        <ChevronRight
          strokeWidth={1.75}
          className={cn(
            "size-3 shrink-0 text-muted-foreground/40 transition-transform duration-200",
            "group-hover/head:text-foreground",
            open && "rotate-90",
          )}
        />
      </button>
      {open ? <div className="flex flex-col">{children}</div> : null}
    </div>
  </section>
);

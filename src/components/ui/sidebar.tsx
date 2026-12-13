import { useState, type ComponentProps, type ReactNode } from "react";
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
  "flex h-[34px] items-center gap-2.5 rounded-[7px] px-2.5",
  "bg-foreground/[0.035] text-xs text-foreground/70",
  "transition-colors focus-within:bg-foreground/[0.055]",
);

interface HeadProps {
  label: string;
  /** Replaces the plain title, e.g. with a scope switcher. */
  title?: ReactNode;
  onClose?: () => void;
}

/**
 * The title bar: the panel's page title, the keycap for its border, and the
 * collapse control. The border is the gesture; the button is the signifier, so
 * the panel never depends on people finding a 1px edge.
 */
export const SidebarHead: React.FC<HeadProps> = ({ label, title, onClose }) => (
  <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/70 pl-3.5 pr-2">
    {title ?? (
      <span className="min-w-0 truncate text-sm font-medium text-foreground/85">
        {label}
      </span>
    )}
    <div className="ml-auto flex shrink-0 items-center gap-1">
      <kbd className="rounded border border-border/50 px-1 font-mono text-2xs leading-4 text-muted-foreground/50">
        {SHORTCUTS.sidebar.tokens.join("+")}
      </kbd>
      {onClose ? (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Collapse sidebar"
          title={`Collapse sidebar (${SHORTCUTS.sidebar.tokens.join("+")})`}
          onClick={onClose}
          className="text-muted-foreground/45 hover:text-foreground"
        >
          <PanelLeftClose className="size-4" strokeWidth={1.75} />
        </Button>
      ) : null}
    </div>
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
              "text-muted-foreground hover:bg-accent hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              open && "bg-accent text-foreground",
            )}
          />
        }
      >
        <span className="flex size-4 shrink-0 items-center justify-center text-primary">
          {icon}
        </span>
        <span className="min-w-0 truncate text-sm font-medium text-foreground/85">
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
        className="flex size-5 shrink-0 items-center justify-center rounded-[4px] text-muted-foreground/60 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Plus className="size-3" strokeWidth={1.75} />
      </button>
    ) : null}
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
  /**
   * Draw the header as the panel's foot bar: full-bleed rule, footer height,
   * no section padding. For blocks that live below the list's scroll area.
   */
  footer?: boolean;
  children: ReactNode;
}

/** The panel's foot bar: every sidebar ends on the same 36px strip. */
export const sidebarFooterClassName =
  "flex h-9 shrink-0 items-center gap-2 border-t border-border/70 px-3.5 text-2xs text-muted-foreground/60";

interface RailProps extends ComponentProps<"button"> {
  /** The panel's side; the rail rides its inner border. */
  side?: "left" | "right";
  /** Which way a press moves the panel, for the cursor and the hover line. */
  state?: "expanded" | "collapsed";
}

/**
 * The panel's border as a handle: a full-height strip on the inner edge that
 * collapses or expands the panel when pressed, the way the shadcn sidebar's
 * rail does. The hairline only thickens on hover or focus, so the resting
 * border stays a single px.
 */
export const SidebarRail: React.FC<RailProps> = ({
  side = "left",
  state = "expanded",
  className,
  ...props
}) => (
  <button
    type="button"
    data-slot="sidebar-rail"
    data-side={side}
    data-state={state}
    className={cn(
      "absolute inset-y-0 z-20 w-4 outline-none",
      "after:pointer-events-none after:absolute after:inset-y-0 after:left-1/2 after:w-[2px] after:-translate-x-1/2 after:rounded-full",
      "after:bg-transparent after:transition-[background-color,width] after:duration-150 ease-out",
      "hover:after:w-[3px] hover:after:bg-foreground/20",
      "focus-visible:after:w-[3px] focus-visible:after:bg-primary/60",
      side === "left"
        ? "right-0 translate-x-1/2 cursor-w-resize"
        : "left-0 -translate-x-1/2 cursor-e-resize",
      side === "left" && state === "collapsed" && "cursor-e-resize",
      side === "right" && state === "collapsed" && "cursor-w-resize",
      className,
    )}
    {...props}
  />
);

/** A hairline group header with a mono count, the rail's section grammar. */
export const SidebarSection: React.FC<SectionProps> = ({
  title,
  count,
  open = true,
  setOpen,
  icon: Icon,
  static: isStatic = false,
  footer = false,
  children,
}) => {
  const headClassName = cn(
    "flex w-full items-center gap-2 text-left text-foreground/70",
    footer
      ? "h-9 rounded-none border-t border-border/70 px-3.5"
      : "h-8 rounded-[6px] px-2",
  );

  const head = (
    <>
      {Icon ? (
        <Icon
          strokeWidth={1.75}
          className="size-3.5 shrink-0 text-muted-foreground/70"
        />
      ) : null}
      <span className="text-xs font-medium">{title}</span>
      <span className="ml-auto font-mono text-2xs tabular-nums text-muted-foreground/50">
        {count}
      </span>
    </>
  );

  return (
    <section className={footer && !open ? undefined : "pb-2.5"}>
      {/* Full-bleed: the line is the panel's own rule, not a row's, so it runs
          edge to edge like the head's border. The foot bar carries it itself so
          its 36px includes the hairline. */}
      {footer ? null : (
        <div aria-hidden className="border-t border-border/70" />
      )}
      <div className={footer ? undefined : "px-2.5 pt-2"}>
        {isStatic ? (
          <div className={headClassName}>{head}</div>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${title}, ${count}`}
            onClick={() => setOpen?.(!open)}
            className={cn(
              "group/head outline-none transition-colors hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              headClassName,
            )}
          >
            {head}
            <ChevronRight
              strokeWidth={1.75}
              className={cn(
                "size-3 shrink-0 text-muted-foreground/40 transition-transform duration-200",
                "group-hover/head:text-foreground",
                open && "rotate-90",
              )}
            />
          </button>
        )}
        {isStatic || open ? (
          <div
            className={cn(
              "flex flex-col gap-[2px] pt-1",
              footer && "px-2.5",
            )}
          >
            {children}
          </div>
        ) : null}
      </div>
    </section>
  );
};

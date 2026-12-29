import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";
import { overlaySurfaceClassName } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

interface NavigationKeyProps {
  event: KeyboardEvent;
}

// eslint-disable-next-line react-refresh/only-export-components -- navigation hook lives with the list it drives.
export const useSuggestionNavigation = <T,>(
  items: readonly T[],
  onChoose: (item: T) => void,
) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Clamp to the filtered list; the stored index can exceed it after filtering.
  const activeIndex = items.length
    ? Math.min(selectedIndex, items.length - 1)
    : 0;

  useEffect(() => {
    rowRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const choose = (index: number) => {
    const item = items[index];
    if (item !== undefined) onChoose(item);
  };

  const registerRow = (index: number) => (element: HTMLDivElement | null) => {
    rowRefs.current[index] = element;
  };

  const handleKeyDown = ({ event }: NavigationKeyProps): boolean => {
    // Empty list: consume navigation so the caret stays put, but let Enter
    // fall through so the composer can decide (send / newline).
    if (!items.length) {
      return event.key === "ArrowUp" || event.key === "ArrowDown";
    }

    if (event.key === "ArrowUp") {
      setSelectedIndex((activeIndex + items.length - 1) % items.length);
      return true;
    }
    if (event.key === "ArrowDown") {
      setSelectedIndex((activeIndex + 1) % items.length);
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      choose(activeIndex);
      return true;
    }
    return false;
  };

  return {
    activeIndex,
    setSelectedIndex,
    choose,
    registerRow,
    handleKeyDown,
  };
};

export const SuggestionPanel: React.FC<ComponentPropsWithoutRef<"div">> = ({
  className,
  children,
  ...props
}) => {
  const panelClassName = cn(
    "z-50 w-72 overflow-hidden rounded-xl text-popover-foreground",
    overlaySurfaceClassName,
    "shadow-lg shadow-black/10",
    className,
  );

  return (
    <div className={panelClassName} {...props}>
      {children}
    </div>
  );
};

/** Full-width picker surface for the composer's inline "#", "@" and "/" pickers. */
export const PickerPanel: React.FC<ComponentPropsWithoutRef<"div">> = ({
  className,
  children,
  ...props
}) => {
  const panelClassName = cn(
    "z-50 flex w-full flex-col overflow-hidden rounded-2xl text-popover-foreground",
    "max-h-[var(--picker-max-height,354px)]",
    overlaySurfaceClassName,
    "shadow-lg shadow-black/15",
    className,
  );

  return (
    <div className={panelClassName} {...props}>
      {children}
    </div>
  );
};

export const PickerScroll: React.FC<{ children: ReactNode }> = ({
  children,
}) => (
  <div
    role="listbox"
    className="flex max-h-[318px] min-h-0 shrink flex-col overflow-y-auto py-1.5"
  >
    {children}
  </div>
);

export const PickerGroup: React.FC<{
  label: string;
  children: ReactNode;
}> = ({ label, children }) => (
  <div role="group" aria-label={label} className="mt-1 first:mt-0">
    <div className="px-3.5 pb-1 pt-2 text-xs font-medium text-content-tertiary">
      {label}
    </div>
    {children}
  </div>
);

interface PickerRowProps {
  selected: boolean;
  rowRef: (element: HTMLDivElement | null) => void;
  onHover: () => void;
  onSelect: () => void;
  icon: LucideIcon;
  label: ReactNode;
  /** Optional inline keycap shown beside the label, e.g. `/btw`. */
  trigger?: string;
  meta?: ReactNode;
}

export const PickerRow: React.FC<PickerRowProps> = ({
  selected,
  rowRef,
  onHover,
  onSelect,
  icon: Icon,
  label,
  trigger,
  meta,
}) => (
  <div
    ref={rowRef}
    role="option"
    aria-selected={selected}
    onMouseEnter={onHover}
    onMouseDown={(event) => event.preventDefault()}
    onClick={onSelect}
    className={cn(
      "mx-1.5 flex h-[35px] cursor-default items-center gap-2.5 rounded-lg px-2.5",
      "text-left text-sm outline-none transition-colors duration-150",
      selected
        ? "bg-accent text-foreground"
        : "text-content-secondary hover:bg-accent/60 hover:text-foreground",
    )}
  >
    <Icon
      strokeWidth={1.75}
      className="size-4 shrink-0 text-content-secondary"
      aria-hidden
    />
    {trigger ? (
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span className="min-w-0 truncate font-medium">{label}</span>
        <kbd className="inline-flex h-[18px] shrink-0 items-center rounded-sm border border-border bg-muted px-1.5 font-mono text-xs font-normal leading-none text-content-secondary">
          {trigger}
        </kbd>
      </span>
    ) : (
      <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
    )}
    {meta ? (
      <span className="max-w-[62%] min-w-0 shrink truncate text-right text-xs font-normal text-content-secondary">
        {meta}
      </span>
    ) : null}
  </div>
);

const headerBarClassName = cn(
  "flex items-center gap-1 border-b border-border/40 px-3.5 py-2",
);

export const SuggestionHeader: React.FC<{ label: string }> = ({ label }) => {
  const labelClassName = cn(
    headerBarClassName,
    "text-xs font-medium text-content-secondary",
  );

  return <div className={labelClassName}>{label}</div>;
};

export const SuggestionListbox: React.FC<{ children: ReactNode }> = ({
  children,
}) => (
  <div
    role="listbox"
    className="flex max-h-64 flex-col gap-0.5 overflow-y-auto p-1"
  >
    {children}
  </div>
);

interface SuggestionRowProps {
  selected: boolean;
  rowRef: (element: HTMLDivElement | null) => void;
  onHover: () => void;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}

export const SuggestionRow: React.FC<SuggestionRowProps> = ({
  selected,
  rowRef,
  onHover,
  onSelect,
  className,
  children,
}) => {
  const rowClassName = cn(
    "group/row flex w-full cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5",
    "text-left text-sm outline-none transition-colors duration-150",
    selected
      ? "bg-accent text-foreground"
      : "text-content-secondary hover:text-foreground",
    className,
  );

  return (
    <div
      ref={rowRef}
      role="option"
      aria-selected={selected}
      onMouseEnter={onHover}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onSelect}
      className={rowClassName}
    >
      {children}
    </div>
  );
};

export const SuggestionLabel: React.FC<{ children: ReactNode }> = ({
  children,
}) => <span className="shrink-0 font-medium">{children}</span>;

export const SuggestionEmpty: React.FC<{ message: string }> = ({ message }) => (
  <p className="px-3.5 py-3 text-xs text-content-tertiary">{message}</p>
);

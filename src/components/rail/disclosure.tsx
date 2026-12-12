import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

interface Props {
  id: string;
  icon: LucideIcon;
  label: string;
  summary?: ReactNode;
  children: ReactNode;
}

/**
 * One rail section as a disclosure row: label, live summary, chevron. Only one
 * settings section is open at a time, so the rail never becomes a wall of
 * controls. Sizes are in rem so the app's text-size setting scales the rail
 * with everything else.
 */
export const RailDisclosure: React.FC<Props> = ({
  id,
  icon: Icon,
  label,
  summary,
  children,
}) => {
  const open = useUIStateStore((state) => state.chatState.railSection === id);
  const setChatState = useUIStateStore((state) => state.setChatState);

  const rowClassName = cn(
    "group/row flex h-[34px] w-full items-center gap-2 rounded-md px-2",
    "text-left text-foreground/70 outline-none transition-colors",
    "hover:bg-accent/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
    open && "text-foreground",
  );

  const chevronClassName = cn(
    "size-3 shrink-0 text-muted-foreground/40 transition-transform duration-150",
    open && "rotate-90",
  );

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setChatState({ railSection: open ? null : id })}
        className={rowClassName}
      >
        <Icon
          strokeWidth={1.75}
          className="size-3.5 shrink-0 text-muted-foreground/60"
        />
        <span className="text-[13px] font-medium">{label}</span>
        {summary ? (
          <span className="ml-auto flex min-w-0 items-center justify-end gap-1.5 truncate font-mono text-[11px] text-muted-foreground/60">
            {summary}
          </span>
        ) : null}
        <ChevronRight strokeWidth={2} className={chevronClassName} />
      </button>
      {open ? <div className="px-2 pb-2.5 pt-0.5">{children}</div> : null}
    </div>
  );
};

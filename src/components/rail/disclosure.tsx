import { useContext } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { RailPeekSection } from "./peek-context";

interface Props {
  id: string;
  icon: LucideIcon;
  label: string;
  summary?: ReactNode;
  children: ReactNode;
}

/**
 * One rail section as a disclosure row: label, live summary, chevron. The
 * scale matches the design render (11.5px label, 9.5px mono summary, 34px row)
 * rather than the app's rem scale, so the rail reads as an instrument panel.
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
  const peekId = useContext(RailPeekSection);

  if (peekId === id) {
    return <div className="flex flex-col">{children}</div>;
  }

  const rowClassName = cn(
    "group/row flex h-[34px] w-full items-center gap-2 rounded-[5px] px-1.5",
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
          className="size-3 shrink-0 text-muted-foreground/75"
        />
        <span className="text-[11.5px] font-medium">{label}</span>
        {summary ? (
          <span className="ml-auto flex min-w-0 items-center justify-end gap-1.5 truncate font-mono text-[9.5px] text-muted-foreground/60">
            {summary}
          </span>
        ) : null}
        <ChevronRight strokeWidth={1.75} className={chevronClassName} />
      </button>
      {open ? <div className="px-1.5 pb-2.5 pt-0.5">{children}</div> : null}
    </div>
  );
};

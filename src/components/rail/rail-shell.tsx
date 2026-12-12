import type { ReactNode } from "react";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

export interface RailTarget {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /**
   * Section opened by this target. Status sections (Needs you, Plan) live
   * above the disclosures, so they open the rail at the top instead.
   */
  section?: string | null;
}

interface Props {
  /** "Session" or "Page" — the rail is one object with two section sets. */
  label: string;
  targets: RailTarget[];
  children: ReactNode;
}

/**
 * The context shelf: a 288px disclosure stack that collapses to a 44px strip.
 * Session and page rails share this shell, its chrome clearance, and its
 * keyboard behavior; only the section sets differ.
 */
export const RailShell: React.FC<Props> = ({ label, targets, children }) => {
  const railOpen = useUIStateStore((state) => state.chatState.railOpen);
  const setChatState = useUIStateStore((state) => state.setChatState);

  useHotkey("Mod+.", () => setChatState({ railOpen: !railOpen }));

  const openTarget = (target: RailTarget) => {
    setChatState({
      railOpen: true,
      railSection: target.section === undefined ? target.id : target.section,
    });
  };

  if (!railOpen) {
    const stripClassName = cn(
      "mx-2 mb-2 mt-12 flex w-11 shrink-0 flex-col items-center gap-[3px] rounded-[10px] border border-border/60",
      "bg-card/60 py-1.5 backdrop-blur-xl",
    );

    const iconClassName =
      "relative flex size-[30px] items-center justify-center rounded-[6px] text-muted-foreground/60 outline-none transition-colors hover:bg-accent/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50";

    return (
      <aside className={stripClassName}>
        <button
          type="button"
          aria-label={`Open ${label.toLowerCase()} rail (⌘.)`}
          onClick={() => setChatState({ railOpen: true })}
          className={iconClassName}
        >
          <PanelRightOpen className="size-3.5" strokeWidth={1.75} />
        </button>
        <span aria-hidden className="my-[3px] h-px w-4 bg-border/50" />
        {targets.map((target) => {
          const Icon = target.icon;
          return (
            <button
              key={target.id}
              type="button"
              title={target.label}
              aria-label={target.label}
              onClick={() => openTarget(target)}
              className={iconClassName}
            >
              <Icon className="size-3.5" strokeWidth={1.75} />
              {target.badge ? (
                <span className="absolute -right-0.5 -top-0.5 flex size-3 items-center justify-center rounded-full bg-amber-500 font-mono text-[8px] leading-none text-background">
                  {target.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </aside>
    );
  }

  const railClassName = cn(
    "absolute bottom-2 right-2 top-12 z-40 flex w-[288px] flex-col overflow-hidden rounded-[10px]",
    "border border-border/60 bg-card/95 shadow-xl backdrop-blur-xl",
    "md:static md:inset-auto md:z-auto md:mx-2 md:mb-2 md:mt-12 md:bg-card/70 md:shadow-none",
  );

  return (
    <aside className={railClassName}>
      <header className="flex h-[38px] shrink-0 items-center gap-2 border-b border-border/40 px-3">
        <span className="text-[10.5px] font-semibold tracking-[0.02em] text-muted-foreground/60">
          {label}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <kbd className="rounded border border-border/50 px-1 font-mono text-[10px] leading-4 text-muted-foreground/50">
            ⌘.
          </kbd>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Collapse context rail"
            onClick={() => setChatState({ railOpen: false })}
            className="size-6 text-muted-foreground/60 hover:text-foreground"
          >
            <PanelRightClose className="size-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-2">
        {children}
      </div>
    </aside>
  );
};

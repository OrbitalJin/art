import { useMemo } from "react";
import {
  Activity,
  Cpu,
  FolderClosed,
  Layers,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  Route,
  Shield,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { usePlanStore } from "@/lib/store/use-plan-store";
import {
  NeedsYouSection,
  PlanSection,
} from "./session-status";
import { usePendingCount } from "./use-pending-prompts";
import {
  AccessSection,
  FoldersSection,
  ModelSection,
  PersonaSection,
  ToolsSection,
} from "./session-scope";
import { BudgetSection, SourcesSection } from "./session-telemetry";

/** Status sections live at the top and are always open. */
type StatusTarget = "needs" | "plan";

interface RailTarget {
  id: string;
  label: string;
  icon: LucideIcon;
  status?: StatusTarget;
  badge?: number;
}

/**
 * The context shelf: everything the session is holding, in one place. Collapsed
 * it is a 44px strip; expanded it is a stack of disclosures. Nothing here
 * overlays the thread.
 */
export const ContextRail = () => {
  const session = useSessionIndex((state) =>
    state.sessions.find((entry) => entry.id === state.activeId),
  );
  const railOpen = useUIStateStore((state) => state.chatState.railOpen);
  const setChatState = useUIStateStore((state) => state.setChatState);
  const pending = usePendingCount(session?.id);
  const plan = usePlanStore((state) =>
    session ? state.bySession[session.id] : undefined,
  );

  useHotkey("Mod+.", () => setChatState({ railOpen: !railOpen }));

  const hasPlan = Boolean(plan && plan.steps.length > 0);

  const targets = useMemo<RailTarget[]>(() => {
    const items: RailTarget[] = [];
    if (pending > 0) {
      items.push({
        id: "needs",
        label: `${pending} waiting on you`,
        icon: Shield,
        status: "needs",
        badge: pending,
      });
    }
    if (hasPlan) {
      items.push({ id: "plan", label: "Plan", icon: Route, status: "plan" });
    }
    items.push(
      { id: "model", label: "Model", icon: Cpu },
      { id: "tools", label: "Tools", icon: Wrench },
      { id: "folders", label: "Folders", icon: FolderClosed },
      { id: "access", label: "Access", icon: Lock },
      { id: "sources", label: "Sources", icon: Layers },
      { id: "budget", label: "Budget", icon: Activity },
    );
    return items;
  }, [pending, hasPlan]);

  if (!session) return null;

  const openTarget = (target: RailTarget) => {
    setChatState({
      railOpen: true,
      railSection: target.status ? null : target.id,
    });
  };

  if (!railOpen) {
    const stripClassName = cn(
      "mx-2 mb-2 mt-12 flex w-11 shrink-0 flex-col items-center gap-0.5 rounded-md border border-border/60",
      "bg-card/60 py-1.5 backdrop-blur-xl",
    );

    const iconClassName =
      "relative flex size-7 items-center justify-center rounded-md text-muted-foreground/60 outline-none transition-colors hover:bg-accent/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50";

    return (
      <aside className={stripClassName}>
        <button
          type="button"
          aria-label="Open context rail (⌘.)"
          onClick={() => setChatState({ railOpen: true })}
          className={iconClassName}
        >
          <PanelRightOpen className="size-3.5" strokeWidth={1.75} />
        </button>
        <span aria-hidden className="my-1 h-px w-4 bg-border/50" />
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
    "absolute bottom-2 right-2 top-12 z-40 flex w-[288px] flex-col overflow-hidden rounded-md",
    "border border-border/60 bg-card/95 shadow-xl backdrop-blur-xl",
    "md:static md:inset-auto md:z-auto md:mx-2 md:mb-2 md:mt-12 md:bg-card/60 md:shadow-none",
  );

  return (
    <aside className={railClassName}>
      <header className="flex h-9 shrink-0 items-center gap-2 border-b border-border/40 px-3.5">
        <span className="text-[10.5px] font-semibold tracking-[0.02em] text-muted-foreground/60">
          Session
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
        <NeedsYouSection sessionId={session.id} />
        <PlanSection sessionId={session.id} />

        <div className="border-t border-border/40 px-1.5 py-1.5 first:border-t-0">
          <ModelSection session={session} />
          <PersonaSection session={session} />
          <ToolsSection session={session} />
          <FoldersSection session={session} />
          <AccessSection session={session} />
          <SourcesSection session={session} />
          <BudgetSection session={session} />
        </div>
      </div>
    </aside>
  );
};

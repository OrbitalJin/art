import { useMemo } from "react";
import {
  Activity,
  Cpu,
  FolderClosed,
  Layers,
  Lock,
  Route,
  Shield,
  Wrench,
} from "lucide-react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { RailShell, type RailTarget } from "./rail-shell";
import { NeedsYouSection, PlanSection } from "./session-status";
import { usePendingCount } from "./use-pending-prompts";
import {
  AccessSection,
  FoldersSection,
  ModelSection,
  PersonaSection,
  ToolsSection,
} from "./session-scope";
import { BudgetSection, SourcesSection } from "./session-telemetry";

/**
 * Everything the session is holding, in one stack. Status lives at the top and
 * stays open; settings are one-at-a-time disclosures.
 */
export const ContextRail = () => {
  const session = useSessionIndex((state) =>
    state.sessions.find((entry) => entry.id === state.activeId),
  );
  const pending = usePendingCount(session?.id);
  const plan = usePlanStore((state) =>
    session ? state.bySession[session.id] : undefined,
  );

  const hasPlan = Boolean(plan && plan.steps.length > 0);

  const targets = useMemo<RailTarget[]>(() => {
    const items: RailTarget[] = [];
    if (pending > 0) {
      items.push({
        id: "needs",
        label: `${pending} waiting on you`,
        icon: Shield,
        section: null,
        badge: pending,
      });
    }
    if (hasPlan) {
      items.push({
        id: "plan",
        label: "Plan",
        icon: Route,
        section: null,
      });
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

  return (
    <RailShell label="Session" targets={targets}>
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
    </RailShell>
  );
};

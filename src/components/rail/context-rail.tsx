import { useMemo, type ReactNode } from "react";
import {
  Activity,
  Book,
  Brain,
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
import { memoryOn as memoryOnFor } from "@/lib/memory/mode";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { ACCESS_MODE_TONES } from "@/lib/store/session/types";
import { RailShell, type RailTarget } from "./rail-shell";
import { RailPeekSection } from "./peek-context";
import { NeedsYouSection, PlanSection } from "./session-status";
import { usePendingCount } from "./use-pending-prompts";
import {
  AccessSection,
  FoldersSection,
  MemorySection,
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
  const globalModelPicker = useSettingsStore(
    (state) => state.globalModelPicker,
  );
  const memoryMode = useSettingsStore((state) => state.memoryMode);

  const hasPlan = Boolean(plan && plan.steps.length > 0);
  const accessTone = ACCESS_MODE_TONES[session?.accessMode ?? "confirm"].text;
  const memoryOn = memoryOnFor(memoryMode, session?.memoryEnabled);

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
    if (!globalModelPicker) {
      items.push({ id: "model", label: "Model", icon: Cpu });
    }
    items.push(
      { id: "tools", label: "Tools", icon: Wrench },
      {
        id: "memory",
        label: memoryOn ? "Memory" : "Memory off",
        icon: memoryOn ? Brain : Lock,
      },
      { id: "folders", label: "Folders", icon: FolderClosed },
      { id: "access", label: "Access", icon: Lock, tone: accessTone },
      { id: "sources", label: "Sources", icon: Layers },
      { id: "budget", label: "Budget", icon: Activity },
    );
    return items;
  }, [pending, hasPlan, accessTone, globalModelPicker, memoryOn]);

  if (!session) return null;

  const disclosures = [
    ...(globalModelPicker
      ? []
      : [
          {
            id: "model",
            label: "Model",
            icon: Cpu,
            node: <ModelSection session={session} />,
          },
        ]),
    {
      id: "persona",
      label: "Persona",
      icon: Book,
      node: <PersonaSection session={session} />,
    },
    {
      id: "tools",
      label: "Tools",
      icon: Wrench,
      node: <ToolsSection session={session} />,
    },
    {
      id: "memory",
      label: "Memory",
      icon: memoryOn ? Brain : Lock,
      node: <MemorySection session={session} />,
    },
    {
      id: "folders",
      label: "Folders",
      icon: FolderClosed,
      node: <FoldersSection session={session} />,
    },
    {
      id: "access",
      label: "Access",
      icon: Lock,
      node: <AccessSection session={session} />,
    },
    {
      id: "sources",
      label: "Sources",
      icon: Layers,
      node: <SourcesSection session={session} />,
    },
    {
      id: "budget",
      label: "Budget",
      icon: Activity,
      node: <BudgetSection session={session} />,
    },
  ];

  const peeks: Record<string, ReactNode> = {
    needs: <NeedsYouSection sessionId={session.id} />,
    plan: <PlanSection sessionId={session.id} />,
    ...Object.fromEntries(disclosures.map((entry) => [entry.id, entry.node])),
  };

  return (
    <RailShell
      label="Context"
      targets={targets}
      peek={(id) =>
        id && peeks[id] ? (
          <RailPeekSection.Provider value={id}>
            {peeks[id]}
          </RailPeekSection.Provider>
        ) : null
      }
    >
      <NeedsYouSection sessionId={session.id} />
      <PlanSection sessionId={session.id} />

      <div className="border-t border-border/70 px-2.5 py-2 first:border-t-0">
        {disclosures.map((entry) => entry.node)}
      </div>
    </RailShell>
  );
};

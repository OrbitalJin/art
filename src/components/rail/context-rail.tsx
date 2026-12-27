import { useMemo } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { accessModeLabel } from "@/lib/store/session/types";
import { RailShell, type InspectorTab } from "./rail-shell";
import { NeedsYouSection, PlanSection } from "./session-status";
import {
  AccessSection,
  FoldersSection,
  ModelSection,
  PersonaSection,
  ToolsSection,
} from "./session-scope";
import { BudgetSection, SourcesSection } from "./session-telemetry";

/**
 * The session inspector, Pi-Roam style: five flat tabs over the session's
 * scope. Overview folds Needs you and Plan together; Model carries persona;
 * Sources keeps the context budget at its foot.
 */
export const ContextRail = () => {
  const session = useSessionIndex((state) =>
    state.sessions.find((entry) => entry.id === state.activeId),
  );
  const accessLabel = accessModeLabel(session?.accessMode ?? "confirm");

  const tabs = useMemo<InspectorTab[]>(() => {
    if (!session) return [];

    return [
      {
        id: "overview",
        label: "Overview",
        panel: (
          <>
            <NeedsYouSection sessionId={session.id} />
            <PlanSection sessionId={session.id} />
          </>
        ),
      },
      {
        id: "model",
        label: "Model",
        panel: (
          <>
            <ModelSection session={session} />
            <PersonaSection session={session} />
          </>
        ),
      },
      {
        id: "tools",
        label: "Tools",
        panel: <ToolsSection session={session} />,
      },
      {
        id: "access",
        label: "Access",
        tone: "ochre",
        title: `Access · ${accessLabel}`,
        panel: (
          <>
            <AccessSection session={session} />
            <FoldersSection session={session} />
          </>
        ),
      },
      {
        id: "sources",
        label: "Sources",
        panel: (
          <>
            <SourcesSection session={session} />
            <BudgetSection session={session} />
          </>
        ),
      },
    ];
  }, [session, accessLabel]);

  if (!session) return null;

  return <RailShell label="Session" tabs={tabs} />;
};

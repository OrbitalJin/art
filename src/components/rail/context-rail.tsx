import { useMemo } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { accessModeLabel, type AccessMode } from "@/lib/store/session/types";
import { RailShell, type InspectorTab } from "./rail-shell";
import { NeedsYouSection, PlanSection } from "./session-status";
import {
  AccessSection,
  FoldersSection,
  ModelSection,
  ToolsSection,
} from "./session-scope";
import { BudgetSection, SourcesSection } from "./session-telemetry";

/**
 * The session inspector, Pi-Roam style: five flat tabs over the session's
 * scope. Overview lists every section; each other tab filters down to its own
 * slice. Sources keeps the context budget at its foot.
 */
const ACCESS_TAB_TONE: Record<AccessMode, "emerald" | "amber" | "red"> = {
  readonly: "emerald",
  confirm: "amber",
  autonomous: "red",
};

export const ContextRail = () => {
  const session = useSessionIndex((state) =>
    state.sessions.find((entry) => entry.id === state.activeId),
  );
  const accessMode = session?.accessMode ?? "confirm";
  const accessLabel = accessModeLabel(accessMode);
  const accessTone = ACCESS_TAB_TONE[accessMode];

  const tabs = useMemo<InspectorTab[]>(() => {
    if (!session) return [];

    return [
      {
        id: "overview",
        label: "Overview",
        panel: (
          <>
            <NeedsYouSection sessionId={session.id} />
            {session.groups?.plan ? <PlanSection sessionId={session.id} /> : null}
            <AccessSection session={session} />
            <ModelSection session={session} />
            <FoldersSection session={session} />
            <ToolsSection session={session} />
            <SourcesSection session={session} />
            <BudgetSection session={session} />
          </>
        ),
      },
      {
        id: "model",
        label: "Model",
        panel: <ModelSection session={session} />,
      },
      {
        id: "tools",
        label: "Tools",
        panel: <ToolsSection session={session} />,
      },
      {
        id: "access",
        label: "Access",
        tone: accessTone,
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
  }, [session, accessLabel, accessTone]);

  if (!session) return null;

  return <RailShell label="Session" tabs={tabs} />;
};

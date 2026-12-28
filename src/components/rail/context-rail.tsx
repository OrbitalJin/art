import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useSideChat } from "@/contexts/chat-context";
import { useFrameLayout } from "@/layout/frame-context";
import {
  accessModeLabel,
  type SessionMeta,
} from "@/lib/store/session/types";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { formatTokens, useContextUsage } from "@/hooks/use-context-usage";
import { usePendingCount } from "./use-pending-prompts";
import { cn } from "@/lib/utils";
import { RailShell, type InspectorTab } from "./rail-shell";
import { NeedsYouSection, PlanSection } from "./session-status";
import {
  AccessSection,
  FoldersSection,
  ModelSection,
  ToolsSection,
} from "./session-scope";
import { BudgetSection, SourcesSection } from "./session-telemetry";
import { InspectorSection } from "./panel";
import { SideChatPanel } from "./side-chat-panel";
import { enabledToolCount } from "./tool-scope";

interface SummaryRowProps {
  label: string;
  value: string;
  onOpen: () => void;
}

const SummaryRow: React.FC<SummaryRowProps> = ({
  label,
  value,
  onOpen,
}) => (
  <button
    type="button"
    onClick={onOpen}
    className={cn(
      "group flex min-h-8 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left",
      "outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
    )}
  >
    <span className="min-w-0 flex-1 text-[11.5px] text-content-secondary">
      {label}
    </span>
    <span className="max-w-[62%] truncate text-right font-mono text-[10px] tabular-nums text-content-primary">
      {value}
    </span>
    <ChevronRight
      aria-hidden
      strokeWidth={1.75}
      className="size-3 shrink-0 text-content-tertiary transition-transform group-hover:translate-x-0.5"
    />
  </button>
);

const SessionOverview: React.FC<{
  session: SessionMeta;
  onOpenTab: (id: string) => void;
}> = ({ session, onOpenTab }) => {
  const pendingCount = usePendingCount(session.id);
  const catalogModels = useModelCatalog();
  const model = modelDisplayOf(session.modelId, catalogModels);
  const usage = useContextUsage(session);
  const toolCount = enabledToolCount(session);

  const accessLabel = accessModeLabel(session.accessMode ?? "confirm");
  const needsYouValue =
    pendingCount === 0
      ? "Nothing waiting"
      : pendingCount === 1
        ? "1 waiting"
        : `${pendingCount} waiting`;
  const toolsValue = toolCount === 1 ? "1 enabled" : `${toolCount} enabled`;
  const budgetValue = `${Math.round(usage.pct)}% · ${formatTokens(usage.context)} of ${formatTokens(usage.limit)}`;

  return (
    <>
      <InspectorSection label="Status">
        <div className="flex flex-col gap-0.5">
          <SummaryRow
            label="Needs you"
            value={needsYouValue}
            onOpen={() => onOpenTab("needs")}
          />
          <SummaryRow
            label="Access"
            value={accessLabel}
            onOpen={() => onOpenTab("access")}
          />
          <SummaryRow
            label="Model"
            value={model.name}
            onOpen={() => onOpenTab("model")}
          />
          <SummaryRow
            label="Tools"
            value={toolsValue}
            onOpen={() => onOpenTab("tools")}
          />
          <SummaryRow
            label="Budget"
            value={budgetValue}
            onOpen={() => onOpenTab("sources")}
          />
        </div>
      </InspectorSection>
      {session.groups?.plan ? (
        <PlanSection sessionId={session.id} />
      ) : null}
    </>
  );
};

/**
 * The session inspector, Pi-Roam style: six flat tabs over the session's
 * scope. Overview is a status summary; each row opens the tab holding its
 * controls.
 */
export const ContextRail: React.FC<{
  onFocusMainComposer?: () => void;
}> = ({ onFocusMainComposer }) => {
  const session = useSessionIndex((state) =>
    state.sessions.find((entry) => entry.id === state.activeId),
  );
  const setChatState = useUIStateStore((state) => state.setChatState);
  const { setInspectorOpen } = useFrameLayout();
  const { sideChat, discardSideChat, sendSideChat, stopSideChat } =
    useSideChat();

  const tabs = useMemo<InspectorTab[]>(() => {
    if (!session) return [];

    const accessLabel = accessModeLabel(session.accessMode ?? "confirm");

    return [
      {
        id: "overview",
        label: "Overview",
        panel: (
          <SessionOverview
            session={session}
            onOpenTab={(id) => setChatState({ railSection: id })}
          />
        ),
      },
      {
        id: "needs",
        label: "Needs you",
        panel: <NeedsYouSection sessionId={session.id} />,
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
  }, [session, setChatState]);

  if (!session) return null;

  const activeSideChat =
    sideChat && sideChat.sessionId === session.id ? sideChat : null;
  const closeSideChat = () => {
    const saved = discardSideChat();
    if (!saved) return;
    setChatState({ railSection: saved.section });
    setInspectorOpen(saved.open);
    onFocusMainComposer?.();
  };

  return (
    <RailShell
      label="Session"
      tabs={tabs}
      takeoverLabel="Side chat"
      takeover={
        activeSideChat ? (
          <SideChatPanel
            key={activeSideChat.chat.id}
            sideChat={activeSideChat}
            fallbackModelId={session.modelId}
            onClose={closeSideChat}
            onSend={sendSideChat}
            onStop={stopSideChat}
          />
        ) : undefined
      }
    />
  );
};

import type { ReactNode } from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { cn } from "@/lib/utils";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { shortcutKeys } from "@/lib/shortcuts";

export interface InspectorTab {
  id: string;
  label: string;
  /** Longer title for the tab button, e.g. "Access · Ask to write". */
  title?: string;
  /** State pigment for the tab label while inactive (Access reflects its mode). */
  tone?: "emerald" | "amber" | "red";
  panel: ReactNode;
}

interface Props {
  /** "Session" or "Page". */
  label: string;
  tabs: InspectorTab[];
}

/**
 * The in-flow right inspector: a flat 308px card pane with a 34px mono header
 * and, when the rail has more than one panel, a horizontal strip of flat tab
 * cells. The top bar's square toggle (or Mod+.) is the only collapse control;
 * closing removes the pane completely. Clicking the active tab stays on it.
 */
const TAB_TONE: Record<NonNullable<InspectorTab["tone"]>, string> = {
  emerald: "text-emerald-600 dark:text-emerald-400",
  amber: "text-amber-600 dark:text-amber-400",
  red: "text-red-600 dark:text-red-400",
};

export const RailShell: React.FC<Props> = ({ label, tabs }) => {
  const railOpen = useUIStateStore((state) => state.chatState.railOpen);
  const railSection = useUIStateStore((state) => state.chatState.railSection);
  const setChatState = useUIStateStore((state) => state.setChatState);

  const fallbackId = tabs[0]?.id ?? "";
  const activeId = tabs.some((tab) => tab.id === railSection)
    ? (railSection as string)
    : fallbackId;
  const active = tabs.find((tab) => tab.id === activeId);

  const toggle = () => setChatState({ railOpen: !railOpen });
  useHotkey(shortcutKeys("rail"), toggle, { ignoreInputs: false });

  return (
    <div
      className={cn(
        "flex min-h-0 shrink-0 overflow-hidden rounded-none",
        railOpen ? "w-[308px]" : "w-0",
      )}
    >
      <aside
        aria-label="Inspector"
        inert={!railOpen}
        className="flex h-full min-h-0 w-[308px] shrink-0 flex-col overflow-hidden border-l border-border bg-card"
      >
        <header className="flex h-[34px] shrink-0 items-center border-b border-border px-3">
          <span className="text-xs font-semibold text-foreground">
            {label}
          </span>
        </header>

        {tabs.length > 1 ? (
          <div
            role="tablist"
            aria-label={`${label} inspector tabs`}
            className="flex h-8 shrink-0 items-stretch border-b border-border bg-card"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`insp-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`insp-panel-${tab.id}`}
                  title={tab.title ?? tab.label}
                  onClick={() => setChatState({ railSection: tab.id })}
                  className={cn(
                    "min-w-0 flex-1 basis-0 overflow-hidden border-r border-border px-0.5 text-ellipsis whitespace-nowrap rounded-none text-[9.5px] font-medium text-muted-foreground outline-none transition-colors last:border-r-0",
                    "hover:bg-accent hover:text-foreground",
                    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
                    isActive &&
                      "bg-accent text-foreground shadow-[inset_0_-2px_0_var(--primary)]",
                    tab.tone && !isActive && TAB_TONE[tab.tone],
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          {active ? (
            tabs.length > 1 ? (
              <div
                key={active.id}
                id={`insp-panel-${active.id}`}
                role="tabpanel"
                aria-labelledby={`insp-tab-${active.id}`}
                className="flex h-full min-h-0 flex-col"
              >
                {active.panel}
              </div>
            ) : (
              <div
                key={active.id}
                className="flex h-full min-h-0 flex-col"
              >
                {active.panel}
              </div>
            )
          ) : null}
        </div>
      </aside>
    </div>
  );
};

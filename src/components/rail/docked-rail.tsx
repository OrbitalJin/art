import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { overlayScrimClassName } from "@/components/ui/overlay";

export interface InspectorTab {
  id: string;
  label: string;
  /** Longer title for the tab button, e.g. "Access · Ask to write". */
  title?: string;
  panel: ReactNode;
}

interface Props {
  /** Accessible name for the rail, e.g. "Calendar". */
  label: string;
  tabs: InspectorTab[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The docked right inspector used by the Tasks calendar day rail: an in-flow
 * 308px card pane at lg and up, or an overlay drawer below lg. It is page-owned
 * and never part of the page frame; the page supplies open state, its top-bar
 * action and shortcut.
 */
export const DockedRail: React.FC<Props> = ({
  label,
  tabs,
  open,
  onOpenChange,
}) => {
  const active = tabs[0];

  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "fixed inset-0 z-40 transition-opacity duration-150 lg:hidden",
          open
            ? cn("opacity-100", overlayScrimClassName)
            : "pointer-events-none bg-transparent opacity-0",
        )}
        onClick={() => onOpenChange(false)}
      />

      <div
        data-state={open ? "expanded" : "collapsed"}
        className={cn(
          "flex min-h-0 shrink-0 overflow-hidden rounded-none motion-reduce:transition-none",
          // Drawer below lg
          "fixed inset-y-0 right-0 z-50 w-[85%] max-w-[308px] border-l border-border bg-card transition-[transform,width] duration-200 ease-out",
          open ? "translate-x-0" : "translate-x-full pointer-events-none",
          // In-flow column at lg and up
          "lg:relative lg:inset-auto lg:right-auto lg:z-auto lg:h-full lg:max-w-none",
          "lg:translate-x-0 lg:border-l lg:border-border lg:bg-card lg:pointer-events-auto",
          open ? "lg:w-[308px]" : "lg:w-0 lg:border-l-0 lg:pointer-events-none",
        )}
      >
        <aside
          aria-label={`${label} inspector`}
          inert={!open}
          className="flex h-full min-h-0 w-full shrink-0 flex-col overflow-hidden lg:w-[308px]"
        >
          {tabs.length > 1 ? (
            <div
              role="tablist"
              aria-label={`${label} inspector tabs`}
              className="flex h-[42px] shrink-0 items-stretch border-b border-border bg-background lg:h-8"
            >
              {tabs.map((tab) => {
                const isActive = tab.id === active?.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`insp-tab-${tab.id}`}
                    aria-selected={isActive}
                    aria-controls={`insp-panel-${tab.id}`}
                    title={tab.title ?? tab.label}
                    className={cn(
                      "min-w-0 flex-1 basis-auto overflow-hidden border-r border-border px-1 text-ellipsis whitespace-nowrap rounded-none text-[9.5px] font-medium text-content-secondary outline-none transition-colors last:border-r-0",
                      "hover:bg-accent hover:text-accent-foreground",
                      "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
                      isActive &&
                        "bg-accent text-content-primary shadow-[inset_0_-2px_0_var(--primary)]",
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
    </>
  );
};

import { Fragment, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  SidebarHead,
  SidebarSearch,
  SidebarSwitcher,
} from "@/components/ui/sidebar";
import { PanelRow } from "@/components/ui/panel-row";
import { cn } from "@/lib/utils";
import { shortcutLabel } from "@/lib/shortcuts";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { createSession } from "@/lib/store/session/commands";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  SESSION_FILTERS,
  SESSION_FILTER_ICONS,
  SESSION_FILTER_LABELS,
  bucketSessions,
  sessionFilterCounts,
  type SessionFilter,
} from "@/lib/session-filter";

/** A rule before the age buckets, and again before the two piles. */
const SEPARATOR_BEFORE = new Set<SessionFilter>(["today", "settled"]);

interface Props {
  onClose?: () => void;
  query: string;
  setQuery: (query: string) => void;
}

export const SidebarHeader: React.FC<Props> = ({
  onClose,
  query,
  setQuery,
}) => {
  const navigate = useNavigate();

  const sessions = useSessionIndex((state) => state.sessions);
  const filter = useUIStateStore(
    (state) => state.chatState.sessionFilter ?? "all",
  );
  const setChatState = useUIStateStore((state) => state.setChatState);

  const counts = useMemo(
    () => sessionFilterCounts(bucketSessions(sessions)),
    [sessions],
  );

  const handleCreate = useCallback(() => {
    const id = createSession();
    navigate(`/session/${id}`);
  }, [navigate]);

  const CurrentIcon = SESSION_FILTER_ICONS[filter];

  return (
    <div className="flex flex-col">
      <SidebarHead
        label="Sessions"
        title={
          <SidebarSwitcher
            icon={<CurrentIcon strokeWidth={1.75} className="size-3" />}
            label={SESSION_FILTER_LABELS[filter]}
            description="Session filter"
          >
            {SESSION_FILTERS.map((id) => {
              const active = filter === id;
              const Icon = SESSION_FILTER_ICONS[id];

              return (
                <Fragment key={id}>
                  {SEPARATOR_BEFORE.has(id) ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem
                    onClick={() => setChatState({ sessionFilter: id })}
                    render={
                      <PanelRow
                        icon={
                          <Icon
                            strokeWidth={1.75}
                            className={cn(
                              "size-4 shrink-0",
                              active && "text-primary",
                            )}
                          />
                        }
                        label={SESSION_FILTER_LABELS[id]}
                        active={active}
                        aria-current={active ? "true" : undefined}
                        trailing={
                          <span className="font-mono text-2xs text-muted-foreground/60">
                            {counts[id]}
                          </span>
                        }
                        className="data-[highlighted]:bg-accent data-[highlighted]:text-foreground"
                      />
                    }
                  />
                </Fragment>
              );
            })}
          </SidebarSwitcher>
        }
        onClose={onClose}
      />

      <div className="px-2.5 pb-2.5 pt-2">
        <SidebarSearch
          value={query}
          onChange={setQuery}
          placeholder="Search sessions"
          onAdd={handleCreate}
          addLabel="New session"
          addShortcut={shortcutLabel("newItem")}
        />
      </div>
    </div>
  );
};

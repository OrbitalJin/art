import { useCallback, useMemo } from "react";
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
import { useSessionIndex } from "@/lib/store/session/index-store";
import { createSession } from "@/lib/store/session/commands";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  SESSION_FILTER_ICONS,
  SESSION_FILTER_LABELS,
  bucketSessions,
  sessionFilterCounts,
  type SessionFilter,
} from "@/lib/session-filter";

interface FilterMenuItemProps {
  id: SessionFilter;
  active: boolean;
  count: number;
  onSelect: (id: SessionFilter) => void;
}

const FilterMenuItem: React.FC<FilterMenuItemProps> = ({
  id,
  active,
  count,
  onSelect,
}) => {
  const Icon = SESSION_FILTER_ICONS[id];
  const label = SESSION_FILTER_LABELS[id];
  const empty = count === 0;
  const iconClassName = cn(
    "size-3 shrink-0",
    empty
      ? "text-content-disabled"
      : active
        ? "text-primary"
        : "text-content-tertiary",
  );
  const labelClassName = empty ? "text-content-disabled" : undefined;
  const countClassName = cn(
    "font-mono text-2xs",
    empty
      ? "text-content-disabled"
      : active
        ? "text-content-secondary"
        : "text-content-tertiary group-data-[highlighted]/row:text-content-secondary",
  );

  return (
    <DropdownMenuItem
      onClick={() => onSelect(id)}
      render={
        <PanelRow
          icon={<Icon strokeWidth={1.75} className={iconClassName} />}
          label={label}
          labelClassName={labelClassName}
          active={active}
          aria-current={active ? "true" : undefined}
          trailing={<span className={countClassName}>{count}</span>}
          className="data-[highlighted]:bg-accent data-[highlighted]:text-foreground"
        />
      }
    />
  );
};

interface Props {
  query: string;
  setQuery: (query: string) => void;
}

export const SidebarHeader: React.FC<Props> = ({ query, setQuery }) => {
  const navigate = useNavigate();

  const sessions = useSessionIndex((state) => state.sessions);
  const filter = useUIStateStore(
    (state) => state.chatState.sessionFilter ?? "all",
  );
  const setChatState = useUIStateStore((state) => state.setChatState);

  const counts = useMemo(() => {
    const needle = query.toLowerCase();
    const matching = needle
      ? sessions.filter((session) =>
          session.title.toLowerCase().includes(needle),
        )
      : sessions;
    return sessionFilterCounts(bucketSessions(matching));
  }, [sessions, query]);

  const handleCreate = useCallback(() => {
    const id = createSession();
    navigate(`/session/${id}`);
  }, [navigate]);

  const selectFilter = useCallback(
    (id: SessionFilter) => setChatState({ sessionFilter: id }),
    [setChatState],
  );

  const CurrentIcon = SESSION_FILTER_ICONS[filter];
  const triggerLabel = SESSION_FILTER_LABELS[filter];

  return (
    <div className="flex flex-col">
      <SidebarHead
        label="Sessions"
        title={
          <SidebarSwitcher
            icon={<CurrentIcon strokeWidth={1.75} className="size-3" />}
            label={triggerLabel}
            description="Session filter"
          >
            <FilterMenuItem
              id="all"
              active={filter === "all"}
              count={counts.all}
              onSelect={selectFilter}
            />
            <FilterMenuItem
              id="pinned"
              active={filter === "pinned"}
              count={counts.pinned}
              onSelect={selectFilter}
            />
            <DropdownMenuSeparator />
            <FilterMenuItem
              id="today"
              active={filter === "today"}
              count={counts.today}
              onSelect={selectFilter}
            />
            <FilterMenuItem
              id="yesterday"
              active={filter === "yesterday"}
              count={counts.yesterday}
              onSelect={selectFilter}
            />
            <FilterMenuItem
              id="thisWeek"
              active={filter === "thisWeek"}
              count={counts.thisWeek}
              onSelect={selectFilter}
            />
            <FilterMenuItem
              id="thisMonth"
              active={filter === "thisMonth"}
              count={counts.thisMonth}
              onSelect={selectFilter}
            />
            <FilterMenuItem
              id="older"
              active={filter === "older"}
              count={counts.older}
              onSelect={selectFilter}
            />
            <DropdownMenuSeparator />
            <FilterMenuItem
              id="settled"
              active={filter === "settled"}
              count={counts.settled}
              onSelect={selectFilter}
            />
            <FilterMenuItem
              id="archived"
              active={filter === "archived"}
              count={counts.archived}
              onSelect={selectFilter}
            />
          </SidebarSwitcher>
        }
      />

      <SidebarSearch
        value={query}
        onChange={setQuery}
        placeholder="Search sessions"
        onAdd={handleCreate}
        addLabel="New session"
        addShortcut="newItem"
      />
    </div>
  );
};

import { useMemo } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { SessionListItem } from "./item";
import { SidebarSection } from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Archive, CalendarDays, CalendarRange, CircleCheck, Clock, Pin, Sun } from "lucide-react";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { GROUP_TITLES } from "@/lib/sidebar-groups";
import {
  SESSION_FILTER_EMPTY,
  SESSION_FILTER_ICONS,
  SESSION_FILTER_LABELS,
  bucketSessions,
  filterSessions,
} from "@/lib/session-filter";

const SessionRows: React.FC<{
  sessions: SessionMeta[];
  onSwitch?: () => void;
}> = ({ sessions, onSwitch }) => {
  const activeId = useSessionIndex((s) => s.activeId);

  return (
    <>
      {sessions.map((session) => (
        <SessionListItem
          key={session.id}
          item={session}
          active={session.id === activeId}
          onSwitch={onSwitch}
        />
      ))}
    </>
  );
};

interface Props {
  onSessionSwitch?: () => void;
  query: string;
}

export const SessionList: React.FC<Props> = ({ onSessionSwitch, query }) => {
  const sessions = useSessionIndex((s) => s.sessions);
  const chatState = useUIStateStore((s) => s.chatState);
  const setChatState = useUIStateStore((s) => s.setChatState);

  const filter = chatState.sessionFilter ?? "all";

  const buckets = useMemo(() => {
    const matching = sessions.filter((session) =>
      session.title.toLowerCase().includes(query.toLowerCase()),
    );
    return bucketSessions(matching);
  }, [sessions, query]);

  const filtered = filter === "all" ? null : filterSessions(buckets, filter);

  const folds = {
    pinned: {
      open: chatState.pinnedOpen,
      set: (open: boolean) => setChatState({ pinnedOpen: open }),
    },
    today: {
      open: chatState.todayOpen,
      set: (open: boolean) => setChatState({ todayOpen: open }),
    },
    yesterday: {
      open: chatState.yesterdayOpen,
      set: (open: boolean) => setChatState({ yesterdayOpen: open }),
    },
    last7Days: {
      open: chatState.last7DaysOpen,
      set: (open: boolean) => setChatState({ last7DaysOpen: open }),
    },
    older: {
      open: chatState.olderOpen,
      set: (open: boolean) => setChatState({ olderOpen: open }),
    },
    archived: {
      open: chatState.archivedOpen,
      set: (open: boolean) => setChatState({ archivedOpen: open }),
    },
  } as const;

  const sections = [
    { key: "pinned", title: "Pinned", sessions: buckets.pinned, icon: Pin },
    {
      key: "today",
      title: GROUP_TITLES.today,
      sessions: buckets.today,
      icon: Sun,
    },
    {
      key: "yesterday",
      title: GROUP_TITLES.yesterday,
      sessions: buckets.yesterday,
      icon: Clock,
    },
    {
      key: "last7Days",
      title: GROUP_TITLES.last7Days,
      sessions: buckets.last7Days,
      icon: CalendarRange,
    },
    {
      key: "older",
      title: GROUP_TITLES.older,
      sessions: buckets.older,
      icon: CalendarDays,
    },
    {
      key: "archived",
      title: "Archived",
      sessions: buckets.archived,
      icon: Archive,
    },
  ].map((section) => ({
    ...section,
    ...folds[section.key as keyof typeof folds],
  }));

  const isEmpty =
    filter === "all"
      ? buckets.active.length === 0 &&
        buckets.archived.length === 0 &&
        buckets.settled.length === 0
      : (filtered?.length ?? 0) === 0;
  const emptyLabel = query.trim() ? "No matches" : SESSION_FILTER_EMPTY[filter];

  // Settled is parked, not filtered away: whichever slice the head shows, the
  // pile stays at the foot of the panel. Choosing Settled itself lifts it back
  // into the list, so it is never drawn twice.
  const showSettled = filter !== "settled" && buckets.settled.length > 0;
  const settledOpen = chatState.settledOpen ?? false;
  const FilterIcon = filter === "all" ? undefined : SESSION_FILTER_ICONS[filter];

  return (
    <>
      <div className="min-w-0 flex-1 overflow-hidden">
        <ScrollArea className="h-full scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
          <div className="flex min-w-0 flex-col pb-3">
            {filtered ? (
              <SidebarSection
                static
                title={SESSION_FILTER_LABELS[filter]}
                count={filtered.length}
                icon={FilterIcon}
              >
                <SessionRows sessions={filtered} onSwitch={onSessionSwitch} />
              </SidebarSection>
            ) : (
              sections.map((section) =>
                section.sessions.length === 0 ? null : (
                  <SidebarSection
                    key={section.key}
                    title={section.title}
                    count={section.sessions.length}
                    icon={section.icon}
                    open={section.open}
                    setOpen={section.set}
                  >
                    <SessionRows
                      sessions={section.sessions}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ),
              )
            )}

            {isEmpty && (
              <div className="flex h-full items-center justify-center pt-[50%] text-xs text-muted-foreground">
                {emptyLabel}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {showSettled ? (
        <div className="shrink-0">
          <SidebarSection
            title="Settled"
            count={buckets.settled.length}
            icon={CircleCheck}
            open={settledOpen}
            setOpen={(open) => setChatState({ settledOpen: open })}
          >
            <div className="max-h-44 overflow-y-auto scroll-fade-y">
              <div className="flex flex-col gap-[2px]">
                <SessionRows
                  sessions={buckets.settled}
                  onSwitch={onSessionSwitch}
                />
              </div>
            </div>
          </SidebarSection>
        </div>
      ) : null}
    </>
  );
};

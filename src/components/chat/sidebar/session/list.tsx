import { useMemo } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { SessionListItem } from "./item";
import { SidebarSection } from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { GROUP_TITLES } from "@/lib/sidebar-groups";
import {
  SESSION_FILTER_EMPTY,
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
    <div className="flex flex-col gap-2">
      {sessions.map((session) => (
        <SessionListItem
          key={session.id}
          item={session}
          active={session.id === activeId}
          onSwitch={onSwitch}
        />
      ))}
    </div>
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

  const hasPinned = buckets.pinned.length > 0;
  const hasToday = buckets.today.length > 0;
  const hasYesterday = buckets.yesterday.length > 0;
  const hasThisWeek = buckets.thisWeek.length > 0;
  const hasThisMonth = buckets.thisMonth.length > 0;
  const hasOlder = buckets.older.length > 0;
  const hasArchived = buckets.archived.length > 0;
  const hasListedGroups =
    hasPinned ||
    hasToday ||
    hasYesterday ||
    hasThisWeek ||
    hasThisMonth ||
    hasOlder;

  return (
    <>
      <div className="min-w-0 flex-1 overflow-hidden">
        <ScrollArea className="h-full scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
          <div className="flex min-w-0 flex-col pt-2">
            {filtered ? (
              <SidebarSection
                static
                title={SESSION_FILTER_LABELS[filter]}
                count={filtered.length}
              >
                <SessionRows sessions={filtered} onSwitch={onSessionSwitch} />
              </SidebarSection>
            ) : (
              <>
                {hasPinned ? (
                  <SidebarSection
                    title="Pinned"
                    count={buckets.pinned.length}
                    open={chatState.pinnedOpen}
                    setOpen={(open) => setChatState({ pinnedOpen: open })}
                  >
                    <SessionRows
                      sessions={buckets.pinned}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}

                {hasToday ? (
                  <SidebarSection
                    title={GROUP_TITLES.today}
                    count={buckets.today.length}
                    open={chatState.todayOpen}
                    setOpen={(open) => setChatState({ todayOpen: open })}
                  >
                    <SessionRows
                      sessions={buckets.today}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}

                {hasYesterday ? (
                  <SidebarSection
                    title={GROUP_TITLES.yesterday}
                    count={buckets.yesterday.length}
                    open={chatState.yesterdayOpen}
                    setOpen={(open) => setChatState({ yesterdayOpen: open })}
                  >
                    <SessionRows
                      sessions={buckets.yesterday}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}

                {hasThisWeek ? (
                  <SidebarSection
                    title={GROUP_TITLES.thisWeek}
                    count={buckets.thisWeek.length}
                    open={chatState.thisWeekOpen}
                    setOpen={(open) => setChatState({ thisWeekOpen: open })}
                  >
                    <SessionRows
                      sessions={buckets.thisWeek}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}

                {hasThisMonth ? (
                  <SidebarSection
                    title={GROUP_TITLES.thisMonth}
                    count={buckets.thisMonth.length}
                    open={chatState.thisMonthOpen}
                    setOpen={(open) => setChatState({ thisMonthOpen: open })}
                  >
                    <SessionRows
                      sessions={buckets.thisMonth}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}

                {hasOlder ? (
                  <SidebarSection
                    title={GROUP_TITLES.older}
                    count={buckets.older.length}
                    open={chatState.olderOpen}
                    setOpen={(open) => setChatState({ olderOpen: open })}
                  >
                    <SessionRows
                      sessions={buckets.older}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}

                {hasArchived ? (
                  <SidebarSection
                    title="Archived"
                    count={buckets.archived.length}
                    open={chatState.archivedOpen}
                    setOpen={(open) => setChatState({ archivedOpen: open })}
                    className={
                      hasListedGroups ? "border-t border-border" : undefined
                    }
                  >
                    <SessionRows
                      sessions={buckets.archived}
                      onSwitch={onSessionSwitch}
                    />
                  </SidebarSection>
                ) : null}
              </>
            )}

            {isEmpty && (
              <div className="flex h-full items-center justify-center px-4 py-10 text-xs text-content-tertiary">
                {emptyLabel}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {showSettled ? (
        <div className="shrink-0 border-t border-border bg-card py-0.5">
          <SidebarSection
            title="Settled"
            count={buckets.settled.length}
            open={settledOpen}
            setOpen={(open) => setChatState({ settledOpen: open })}
            className="pb-0"
          >
            <div className="max-h-56 overflow-y-auto overscroll-contain scroll-fade-y pb-1">
              <SessionRows
                sessions={buckets.settled}
                onSwitch={onSessionSwitch}
              />
            </div>
          </SidebarSection>
        </div>
      ) : null}
    </>
  );
};

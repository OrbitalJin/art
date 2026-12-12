import { useMemo } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { SessionListItem } from "./item";
import { SidebarSection } from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Archive, Pin } from "lucide-react";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

const getTimeGroup = (updatedAt: number) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();

  if (updatedAt >= todayStartMs) return "today";

  const yesterdayStartMs = todayStartMs - 86400000;
  if (updatedAt >= yesterdayStartMs) return "yesterday";

  const sevenDaysAgoMs = todayStartMs - 7 * 86400000;
  if (updatedAt >= sevenDaysAgoMs) return "last7Days";

  return "older";
};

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

  const isPinnedOpen = chatState.pinnedOpen;
  const isArchivedOpen = chatState.archivedOpen;
  const isTodayOpen = chatState.todayOpen;
  const isYesterdayOpen = chatState.yesterdayOpen;
  const isLast7DaysOpen = chatState.last7DaysOpen;
  const isOlderOpen = chatState.olderOpen;

  const setIsPinnedOpen = (open: boolean) => setChatState({ pinnedOpen: open });
  const setIsArchivedOpen = (open: boolean) =>
    setChatState({ archivedOpen: open });
  const setIsTodayOpen = (open: boolean) => setChatState({ todayOpen: open });
  const setIsYesterdayOpen = (open: boolean) =>
    setChatState({ yesterdayOpen: open });
  const setIsLast7DaysOpen = (open: boolean) =>
    setChatState({ last7DaysOpen: open });
  const setIsOlderOpen = (open: boolean) => setChatState({ olderOpen: open });

  const { pinned, regular, archived } = useMemo(() => {
    const filtered = sessions.filter((session) =>
      session.title.toLowerCase().includes(query.toLowerCase()),
    );

    return {
      pinned: filtered
        .filter((session) => session.pinned && !session.archived)
        .sort((a, b) => b.updatedAt - a.updatedAt),
      regular: filtered
        .filter((session) => !session.pinned && !session.archived)
        .sort((a, b) => b.updatedAt - a.updatedAt),
      archived: filtered
        .filter((session) => session.archived)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    };
  }, [sessions, query]);

  const today = useMemo(
    () => regular.filter((s) => getTimeGroup(s.updatedAt) === "today"),
    [regular],
  );
  const yesterday = useMemo(
    () => regular.filter((s) => getTimeGroup(s.updatedAt) === "yesterday"),
    [regular],
  );
  const last7Days = useMemo(
    () => regular.filter((s) => getTimeGroup(s.updatedAt) === "last7Days"),
    [regular],
  );
  const older = useMemo(
    () => regular.filter((s) => getTimeGroup(s.updatedAt) === "older"),
    [regular],
  );

  const isEmpty =
    archived.length === 0 && regular.length === 0 && pinned.length === 0;
  const emptyLabel = query.trim() ? "No matches" : "No sessions yet";

  return (
    <div className="min-w-0 flex-1 overflow-hidden">
      <ScrollArea className="h-full px-2 scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
        <div className="flex min-w-0 flex-col pb-2">
          {pinned.length > 0 && (
            <SidebarSection
              title="Pinned"
              count={pinned.length}
              icon={Pin}
              open={isPinnedOpen}
              setOpen={setIsPinnedOpen}
            >
              <SessionRows sessions={pinned} onSwitch={onSessionSwitch} />
            </SidebarSection>
          )}

          {today.length > 0 && (
            <SidebarSection
              title="Today"
              count={today.length}
              open={isTodayOpen}
              setOpen={setIsTodayOpen}
            >
              <SessionRows sessions={today} onSwitch={onSessionSwitch} />
            </SidebarSection>
          )}

          {yesterday.length > 0 && (
            <SidebarSection
              title="Yesterday"
              count={yesterday.length}
              open={isYesterdayOpen}
              setOpen={setIsYesterdayOpen}
            >
              <SessionRows sessions={yesterday} onSwitch={onSessionSwitch} />
            </SidebarSection>
          )}

          {last7Days.length > 0 && (
            <SidebarSection
              title="Last 7 days"
              count={last7Days.length}
              open={isLast7DaysOpen}
              setOpen={setIsLast7DaysOpen}
            >
              <SessionRows sessions={last7Days} onSwitch={onSessionSwitch} />
            </SidebarSection>
          )}

          {older.length > 0 && (
            <SidebarSection
              title="Older"
              count={older.length}
              open={isOlderOpen}
              setOpen={setIsOlderOpen}
            >
              <SessionRows sessions={older} onSwitch={onSessionSwitch} />
            </SidebarSection>
          )}

          {archived.length > 0 && (
            <SidebarSection
              title="Archived"
              count={archived.length}
              open={isArchivedOpen}
              icon={Archive}
              setOpen={setIsArchivedOpen}
            >
              <SessionRows sessions={archived} onSwitch={onSessionSwitch} />
            </SidebarSection>
          )}

          {isEmpty && (
            <div className="flex h-full items-center justify-center pt-[50%] text-xs text-muted-foreground/60">
              {emptyLabel}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

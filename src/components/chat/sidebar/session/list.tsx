import { useMemo } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { SessionListItem } from "./item";
import { SidebarSection } from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Archive, Pin } from "lucide-react";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  GROUP_TITLES,
  getTimeGroup,
  type SidebarGroupKey,
} from "@/lib/sidebar-groups";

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

  const byGroup = useMemo(() => {
    const groups = {
      today: [],
      yesterday: [],
      last7Days: [],
      older: [],
    } as Record<SidebarGroupKey, SessionMeta[]>;
    for (const session of regular) {
      groups[getTimeGroup(session.updatedAt)].push(session);
    }
    return groups;
  }, [regular]);

  const folds = {
    pinned: { open: chatState.pinnedOpen, set: (open: boolean) => setChatState({ pinnedOpen: open }) },
    today: { open: chatState.todayOpen, set: (open: boolean) => setChatState({ todayOpen: open }) },
    yesterday: { open: chatState.yesterdayOpen, set: (open: boolean) => setChatState({ yesterdayOpen: open }) },
    last7Days: { open: chatState.last7DaysOpen, set: (open: boolean) => setChatState({ last7DaysOpen: open }) },
    older: { open: chatState.olderOpen, set: (open: boolean) => setChatState({ olderOpen: open }) },
    archived: { open: chatState.archivedOpen, set: (open: boolean) => setChatState({ archivedOpen: open }) },
  } as const;

  const sections = [
    { key: "pinned", title: "Pinned", sessions: pinned, icon: Pin },
    ...(["today", "yesterday", "last7Days", "older"] as const).map((key) => ({
      key,
      title: GROUP_TITLES[key],
      sessions: byGroup[key],
      icon: undefined,
    })),
    { key: "archived", title: "Archived", sessions: archived, icon: Archive },
  ].map((section) => ({
    ...section,
    ...folds[section.key as keyof typeof folds],
  }));

  const isEmpty =
    archived.length === 0 && regular.length === 0 && pinned.length === 0;
  const emptyLabel = query.trim() ? "No matches" : "No sessions yet";

  return (
    <div className="min-w-0 flex-1 overflow-hidden">
      <ScrollArea className="h-full scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
        <div className="flex min-w-0 flex-col pb-3">
          {sections.map((section) =>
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

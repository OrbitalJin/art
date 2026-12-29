import { useMemo } from "react";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { PageListItem } from "@/components/journal/sidebar/page/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { SidebarSection } from "@/components/ui/sidebar";
import {
  GROUP_TITLES,
  getTimeGroup,
  type SidebarGroupKey,
} from "@/lib/sidebar-groups";
import type { PageMeta } from "@/lib/store/journal/types";

interface Props {
  query: string;
  selectedTags: string[];
}

const PageRows: React.FC<{
  pages: PageMeta[];
  activeId: string | null;
}> = ({ pages, activeId }) => (
  <div className="flex flex-col gap-2">
    {pages.map((page) => (
      <PageListItem
        key={page.id}
        id={page.id}
        pinned={page.pinned}
        title={page.title}
        active={page.id === activeId}
        updatedAt={page.updatedAt}
      />
    ))}
  </div>
);

export const PageList: React.FC<Props> = ({ query, selectedTags }) => {
  const currentTab = useJournalIndex((state) => state.currentWorkspace);
  const activeId = useJournalIndex((state) => state.activeId);
  const pages = useJournalIndex((state) => state.pages);
  const journalState = useUIStateStore((s) => s.journalState);
  const setJournalState = useUIStateStore((s) => s.setJournalState);

  const { pinned, regular, archived } = useMemo(() => {
    const matchesQuery = (page: {
      title: string;
      tags: string[];
      workspace: string;
    }) => {
      const matchesSearch = page.title
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesTags =
        selectedTags.length === 0 ||
        selectedTags.every((tag) => page.tags.includes(tag));
      const matchesWorkspace = page.workspace === currentTab;
      return matchesSearch && matchesTags && matchesWorkspace;
    };

    const byUpdated = (a: PageMeta, b: PageMeta) =>
      b.updatedAt - a.updatedAt;

    const filtered = pages.filter(matchesQuery).sort(byUpdated);

    return {
      pinned: filtered.filter((page) => page.pinned && !page.archived),
      regular: filtered.filter((page) => !page.pinned && !page.archived),
      archived: pages
        .filter((page) => page.archived)
        .filter(matchesQuery)
        .sort(byUpdated),
    };
  }, [pages, query, selectedTags, currentTab]);

  const byGroup = useMemo(() => {
    const groups = {
      today: [],
      yesterday: [],
      thisWeek: [],
      thisMonth: [],
      older: [],
    } as Record<SidebarGroupKey, PageMeta[]>;
    for (const page of regular) {
      groups[getTimeGroup(page.updatedAt)].push(page);
    }
    return groups;
  }, [regular]);

  const isEmpty =
    pinned.length === 0 && regular.length === 0 && archived.length === 0;
  const emptyLabel =
    query.trim() || selectedTags.length > 0 ? "No matches" : "No pages yet";

  const hasPinned = pinned.length > 0;
  const hasToday = byGroup.today.length > 0;
  const hasYesterday = byGroup.yesterday.length > 0;
  const hasThisWeek = byGroup.thisWeek.length > 0;
  const hasThisMonth = byGroup.thisMonth.length > 0;
  const hasOlder = byGroup.older.length > 0;
  const hasArchived = archived.length > 0;
  const hasListedGroups =
    hasPinned ||
    hasToday ||
    hasYesterday ||
    hasThisWeek ||
    hasThisMonth ||
    hasOlder;

  return (
    <div className="min-w-0 flex-1 overflow-hidden">
      <ScrollArea className="h-full scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
        <div className="flex min-w-0 flex-col pt-2">
          {hasPinned ? (
            <SidebarSection
              title="Pinned"
              count={pinned.length}
              open={journalState.pinnedOpen}
              setOpen={(open) => setJournalState({ pinnedOpen: open })}
            >
              <PageRows pages={pinned} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {hasToday ? (
            <SidebarSection
              title={GROUP_TITLES.today}
              count={byGroup.today.length}
              open={journalState.todayOpen}
              setOpen={(open) => setJournalState({ todayOpen: open })}
            >
              <PageRows pages={byGroup.today} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {hasYesterday ? (
            <SidebarSection
              title={GROUP_TITLES.yesterday}
              count={byGroup.yesterday.length}
              open={journalState.yesterdayOpen}
              setOpen={(open) => setJournalState({ yesterdayOpen: open })}
            >
              <PageRows pages={byGroup.yesterday} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {hasThisWeek ? (
            <SidebarSection
              title={GROUP_TITLES.thisWeek}
              count={byGroup.thisWeek.length}
              open={journalState.thisWeekOpen}
              setOpen={(open) => setJournalState({ thisWeekOpen: open })}
            >
              <PageRows pages={byGroup.thisWeek} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {hasThisMonth ? (
            <SidebarSection
              title={GROUP_TITLES.thisMonth}
              count={byGroup.thisMonth.length}
              open={journalState.thisMonthOpen}
              setOpen={(open) => setJournalState({ thisMonthOpen: open })}
            >
              <PageRows pages={byGroup.thisMonth} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {hasOlder ? (
            <SidebarSection
              title={GROUP_TITLES.older}
              count={byGroup.older.length}
              open={journalState.olderOpen}
              setOpen={(open) => setJournalState({ olderOpen: open })}
            >
              <PageRows pages={byGroup.older} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {hasArchived ? (
            <SidebarSection
              title="Archived"
              count={archived.length}
              open={journalState.archivedOpen}
              setOpen={(open) => setJournalState({ archivedOpen: open })}
              className={
                hasListedGroups ? "border-t border-border" : undefined
              }
            >
              <PageRows pages={archived} activeId={activeId} />
            </SidebarSection>
          ) : null}

          {isEmpty && (
            <div className="flex h-full items-center justify-center px-4 py-10 text-xs text-content-tertiary">
              {emptyLabel}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

import { useMemo } from "react";
import { Archive, Pin } from "lucide-react";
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

interface Props {
  query: string;
  selectedTags: string[];
}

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

    const filtered = pages
      .filter(matchesQuery)
      .sort((a, b) => b.createdAt - a.createdAt);

    return {
      pinned: filtered.filter((page) => page.pinned && !page.archived),
      regular: filtered.filter((page) => !page.pinned && !page.archived),
      archived: pages
        .filter((page) => page.archived)
        .filter(matchesQuery)
        .sort((a, b) => b.createdAt - a.createdAt),
    };
  }, [pages, query, selectedTags, currentTab]);

  const byGroup = useMemo(() => {
    const groups = {
      today: [],
      yesterday: [],
      last7Days: [],
      older: [],
    } as Record<SidebarGroupKey, typeof regular>;
    for (const page of regular) {
      groups[getTimeGroup(page.createdAt)].push(page);
    }
    return groups;
  }, [regular]);

  const folds = {
    pinned: { open: journalState.pinnedOpen, set: (open: boolean) => setJournalState({ pinnedOpen: open }) },
    today: { open: journalState.todayOpen, set: (open: boolean) => setJournalState({ todayOpen: open }) },
    yesterday: { open: journalState.yesterdayOpen, set: (open: boolean) => setJournalState({ yesterdayOpen: open }) },
    last7Days: { open: journalState.last7DaysOpen, set: (open: boolean) => setJournalState({ last7DaysOpen: open }) },
    older: { open: journalState.olderOpen, set: (open: boolean) => setJournalState({ olderOpen: open }) },
    archived: { open: journalState.archivedOpen, set: (open: boolean) => setJournalState({ archivedOpen: open }) },
  } as const;

  const sections = [
    { key: "pinned", title: "Pinned", items: pinned, icon: Pin },
    ...(["today", "yesterday", "last7Days", "older"] as const).map((key) => ({
      key,
      title: GROUP_TITLES[key],
      items: byGroup[key],
      icon: undefined,
    })),
    { key: "archived", title: "Archived", items: archived, icon: Archive },
  ].map((section) => ({
    ...section,
    ...folds[section.key as keyof typeof folds],
  }));

  const isEmpty =
    pinned.length === 0 && regular.length === 0 && archived.length === 0;
  const emptyLabel =
    query.trim() || selectedTags.length > 0 ? "No matches" : "No pages yet";

  const rows = (items: typeof regular) =>
    items.map((page) => (
      <PageListItem
        key={page.id}
        id={page.id}
        pinned={page.pinned}
        title={page.title}
        active={page.id === activeId}
        updatedAt={page.updatedAt}
        tags={page.tags}
        wordCount={page.wordCount}
      />
    ));

  return (
    <div className="min-w-0 flex-1 overflow-hidden">
      <ScrollArea className="h-full scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
        <div className="flex min-w-0 flex-col pb-2">
          {sections.map((section) =>
            section.items.length === 0 ? null : (
              <SidebarSection
                key={section.key}
                title={section.title}
                count={section.items.length}
                icon={section.icon}
                open={section.open}
                setOpen={section.set}
              >
                {rows(section.items)}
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

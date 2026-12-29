import { useMemo } from "react";
import {
  GitBranch,
  Info,
  LayoutDashboard,
  List,
  MessageSquare,
  Tag as TagIcon,
} from "lucide-react";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import type { PageMeta } from "@/lib/store/journal/types";
import { RailShell, type RailTab } from "./rail-shell";
import { ContentsSection } from "./page-rail-contents";
import {
  DetailsSection,
  RelatedSection,
  TagsSection,
  UsedInSection,
} from "./page-rail-sections";

/**
 * The page's floating rail: the current Overview, Outline, Used in, Related,
 * Tags and Details sections on the peek/pin shelf.
 */
export const PageRail: React.FC<{ page: PageMeta }> = ({ page }) => {
  const pages = useJournalIndex((state) => state.pages);
  const railOpen = useUIStateStore((state) => state.journalState.railOpen);
  const railPinned = useUIStateStore((state) => state.journalState.railPinned);
  const railSection = useUIStateStore(
    (state) => state.journalState.railSection,
  );
  const setJournalState = useUIStateStore((state) => state.setJournalState);

  const relatedCount = useMemo(() => {
    if (page.tags.length === 0) return 0;
    return pages.filter(
      (entry) =>
        entry.id !== page.id &&
        entry.tags.filter((tag) => page.tags.includes(tag)).length >= 2,
    ).length;
  }, [pages, page.id, page.tags]);

  const tabs = useMemo<RailTab[]>(
    () => [
      {
        id: "overview",
        label: "Overview",
        icon: LayoutDashboard,
        // The full stack shows each underlying section once, in order.
        inStack: false,
        panel: (
          <>
            <UsedInSection pageId={page.id} />
            <RelatedSection page={page} />
            <TagsSection page={page} />
            <DetailsSection page={page} />
          </>
        ),
      },
      {
        id: "outline",
        label: "Outline",
        icon: List,
        panel: <ContentsSection pageId={page.id} />,
      },
      {
        id: "used",
        label: "Used in",
        icon: MessageSquare,
        panel: <UsedInSection pageId={page.id} />,
      },
      {
        id: "related",
        label: "Related",
        icon: GitBranch,
        badge: relatedCount > 0 ? relatedCount : undefined,
        panel: <RelatedSection page={page} />,
      },
      {
        id: "tags",
        label: "Tags",
        icon: TagIcon,
        panel: <TagsSection page={page} />,
      },
      {
        id: "details",
        label: "Details",
        icon: Info,
        panel: <DetailsSection page={page} />,
      },
    ],
    [page, relatedCount],
  );

  return (
    <RailShell
      label="Page"
      tabs={tabs}
      rail={{
        railOpen,
        railPinned,
        railSection,
        setRail: setJournalState,
      }}
    />
  );
};

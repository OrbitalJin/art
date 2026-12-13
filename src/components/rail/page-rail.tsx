import { useMemo } from "react";
import { GitBranch, Info, List, MessageSquare, Tag as TagIcon } from "lucide-react";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import type { PageMeta } from "@/lib/store/journal/types";
import { RailPeekSection } from "./peek-context";
import { RailShell, type RailTarget } from "./rail-shell";
import { ContentsSection } from "./page-rail-contents";
import {
  DetailsSection,
  RelatedSection,
  TagsSection,
  UsedInSection,
} from "./page-rail-sections";

/**
 * The page's context shelf: outline, where it was used, related pages, tags,
 * and stats. Same shell and disclosure grammar as the session rail.
 */
export const PageRail: React.FC<{ page: PageMeta }> = ({ page }) => {
  const pages = useJournalIndex((state) => state.pages);

  const relatedCount = useMemo(() => {
    if (page.tags.length === 0) return 0;
    return pages.filter(
      (entry) =>
        entry.id !== page.id &&
        entry.tags.filter((tag) => page.tags.includes(tag)).length >= 2,
    ).length;
  }, [pages, page.id, page.tags]);

  const sections = [
    { id: "contents", label: "Contents", icon: List, node: <ContentsSection pageId={page.id} /> },
    { id: "used", label: "Used in", icon: MessageSquare, node: <UsedInSection pageId={page.id} /> },
    { id: "related", label: "Related", icon: GitBranch, node: <RelatedSection page={page} /> },
    { id: "tags", label: "Tags", icon: TagIcon, node: <TagsSection page={page} /> },
    { id: "details", label: "Details", icon: Info, node: <DetailsSection page={page} /> },
  ];

  const targets: RailTarget[] = sections.map((section) => ({
    id: section.id,
    label: section.label,
    icon: section.icon,
    badge:
      section.id === "related" && relatedCount > 0 ? relatedCount : undefined,
  }));

  return (
    <RailShell
      label="Page"
      targets={targets}
      peek={(id) => {
        const section = sections.find((entry) => entry.id === id);
        return section ? (
          <RailPeekSection.Provider value={section.id}>
            {section.node}
          </RailPeekSection.Provider>
        ) : null;
      }}
    >
      <div className="px-2.5 py-1">
        {sections.map((section) => (
          <div key={section.id}>{section.node}</div>
        ))}
      </div>
    </RailShell>
  );
};

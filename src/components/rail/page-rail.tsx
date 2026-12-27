import { RailShell, type InspectorTab } from "./rail-shell";
import { ContentsSection } from "./page-rail-contents";
import {
  DetailsSection,
  RelatedSection,
  TagsSection,
  UsedInSection,
} from "./page-rail-sections";
import type { PageMeta } from "@/lib/store/journal/types";

/** The page inspector: outline, used-in, related, tags, and details. */
export const PageRail: React.FC<{ page: PageMeta }> = ({ page }) => {
  const tabs: InspectorTab[] = [
    {
      id: "outline",
      label: "Outline",
      panel: <ContentsSection pageId={page.id} />,
    },
    {
      id: "used",
      label: "Used in",
      panel: <UsedInSection pageId={page.id} />,
    },
    {
      id: "related",
      label: "Related",
      panel: <RelatedSection page={page} />,
    },
    {
      id: "tags",
      label: "Tags",
      panel: <TagsSection page={page} />,
    },
    {
      id: "details",
      label: "Details",
      panel: <DetailsSection page={page} />,
    },
  ];

  return <RailShell label="Page" tabs={tabs} />;
};

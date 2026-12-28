import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, MessageSquare, Tag as TagIcon } from "lucide-react";
import { cn, formatDate, formatDateAsAgo } from "@/lib/utils";
import { usePageMarkdown } from "@/lib/store/journal/content-store";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useFrameLayout } from "@/layout/frame-context";
import type { PageMeta } from "@/lib/store/journal/types";
import { InspectorSection } from "./panel";
import { EmptyNote, Row } from "./rail-rows";
import { usePageUsage } from "./use-page-usage";

export const UsedInSection: React.FC<{ pageId: string }> = ({ pageId }) => {
  const navigate = useNavigate();
  const { items, loading, refresh } = usePageUsage(pageId);

  return (
    <InspectorSection
      label="Used in"
      summary={
        loading ? "…" : items && items.length > 0 ? items.length : "none"
      }
    >
      {loading ? (
        <EmptyNote>Looking for sessions that used this page…</EmptyNote>
      ) : items && items.length > 0 ? (
        <div className="flex flex-col">
          {items.map((item) => (
            <Row key={item.id} onClick={() => navigate(`/session/${item.id}`)}>
              <MessageSquare className="size-3 shrink-0 text-content-secondary" />
              <span className="truncate">{item.title}</span>
              <span className="ml-auto shrink-0 font-mono text-3xs text-content-secondary">
                {formatDateAsAgo(item.updatedAt)}
              </span>
            </Row>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <EmptyNote>No session has attached this page yet.</EmptyNote>
          <button
            type="button"
            onClick={refresh}
            className="ml-auto shrink-0 text-2xs text-content-secondary outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Refresh
          </button>
        </div>
      )}
    </InspectorSection>
  );
};

export const RelatedSection: React.FC<{ page: PageMeta }> = ({ page }) => {
  const navigate = useNavigate();
  const pages = useJournalIndex((state) => state.pages);

  const related = useMemo(() => {
    if (page.tags.length === 0) return [];
    return pages
      .filter((entry) => {
        if (entry.id === page.id) return false;
        const shared = entry.tags.filter((tag) => page.tags.includes(tag));
        return shared.length >= 2;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 6);
  }, [pages, page.id, page.tags]);

  return (
    <InspectorSection
      label="Related"
      summary={related.length > 0 ? related.length : "none"}
    >
      {related.length === 0 ? (
        <EmptyNote>
          Pages sharing at least two tags will appear here.
        </EmptyNote>
      ) : (
        <div className="flex flex-col">
          {related.map((entry) => (
            <Row
              key={entry.id}
              onClick={() => navigate(`/journal/${entry.id}`)}
            >
              <FileText className="size-3 shrink-0 text-content-secondary" />
              <span className="truncate font-medium">{entry.title}</span>
            </Row>
          ))}
        </div>
      )}
    </InspectorSection>
  );
};

export const TagsSection: React.FC<{ page: PageMeta }> = ({ page }) => {
  const selectedTags = useUIStateStore(
    (state) => state.journalState.selectedTags,
  );
  const setJournalState = useUIStateStore((state) => state.setJournalState);
  const { setSidebarOpen } = useFrameLayout();

  const toggle = (tag: string) => {
    const active = selectedTags.includes(tag);
    setJournalState({
      selectedTags: active
        ? selectedTags.filter((entry) => entry !== tag)
        : [...selectedTags, tag],
    });
    setSidebarOpen(true);
  };

  return (
    <InspectorSection
      label="Tags"
      summary={page.tags.length > 0 ? page.tags.length : "none"}
    >
      {page.tags.length === 0 ? (
        <EmptyNote>This page has no tags yet.</EmptyNote>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {page.tags.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggle(tag)}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5",
                  "font-mono text-[8px] leading-[1.6] outline-none transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-ring/50",
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-muted text-content-secondary hover:bg-accent hover:text-foreground",
                )}
              >
                <TagIcon className="size-3" />
                {tag}
              </button>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={() => setSidebarOpen(true)}
        className="mt-2 text-[11px] text-content-secondary outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Filter the page list
      </button>
    </InspectorSection>
  );
};

export const DetailsSection: React.FC<{ page: PageMeta }> = ({ page }) => {
  const markdown = usePageMarkdown(page.id) ?? "";
  const characters = markdown.length;
  const minutes = Math.max(1, Math.ceil(page.wordCount / 200));

  const rows: { label: string; value: string }[] = [
    { label: "Words", value: page.wordCount.toLocaleString("en-US") },
    { label: "Characters", value: characters.toLocaleString("en-US") },
    { label: "Reading time", value: `${minutes} min` },
    { label: "Created", value: formatDate(page.createdAt) },
    { label: "Updated", value: formatDateAsAgo(page.updatedAt) },
  ];

  return (
    <InspectorSection
      label="Details"
      summary={`${page.wordCount.toLocaleString("en-US")} words`}
    >
      <dl className="flex flex-col">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 py-1 text-[11.5px]"
          >
            <dt className="text-content-secondary">{row.label}</dt>
            <dd className="font-mono text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
    </InspectorSection>
  );
};

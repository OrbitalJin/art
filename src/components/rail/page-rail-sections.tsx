import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  GitBranch,
  Info,
  MessageSquare,
  Tag as TagIcon,
} from "lucide-react";
import { cn, formatDate, formatDateAsAgo } from "@/lib/utils";
import { usePageMarkdown } from "@/lib/store/journal/content-store";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import type { PageMeta } from "@/lib/store/journal/types";
import { RailDisclosure } from "./disclosure";
import { EmptyNote, Row } from "./rail-rows";
import { usePageUsage } from "./use-page-usage";

export const UsedInSection: React.FC<{ pageId: string }> = ({ pageId }) => {
  const navigate = useNavigate();
  const { items, loading, refresh } = usePageUsage(pageId);

  return (
    <RailDisclosure
      id="used"
      icon={MessageSquare}
      label="Used in"
      summary={loading ? "…" : items && items.length > 0 ? items.length : "none"}
    >
      {loading ? (
        <EmptyNote>Looking for sessions that used this page…</EmptyNote>
      ) : items && items.length > 0 ? (
        <div className="flex flex-col">
          {items.map((item) => (
            <Row key={item.id} onClick={() => navigate(`/session/${item.id}`)}>
              <MessageSquare className="size-3 shrink-0 text-muted-foreground/50" />
              <span className="truncate">{item.title}</span>
              <span className="ml-auto shrink-0 font-mono text-[9.5px] text-muted-foreground/40">
                {formatDateAsAgo(item.updatedAt)}
              </span>
            </Row>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 px-2 pb-1">
          <EmptyNote>No session has attached this page yet.</EmptyNote>
          <button
            type="button"
            onClick={refresh}
            className="ml-auto shrink-0 pb-1 text-[10.5px] text-muted-foreground/50 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Refresh
          </button>
        </div>
      )}
    </RailDisclosure>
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
    <RailDisclosure
      id="related"
      icon={GitBranch}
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
              <FileText className="size-3 shrink-0 text-muted-foreground/50" />
              <span className="truncate">{entry.title}</span>
            </Row>
          ))}
        </div>
      )}
    </RailDisclosure>
  );
};

export const TagsSection: React.FC<{ page: PageMeta }> = ({ page }) => {
  const selectedTags = useUIStateStore(
    (state) => state.journalState.selectedTags,
  );
  const setJournalState = useUIStateStore((state) => state.setJournalState);

  const toggle = (tag: string) => {
    const active = selectedTags.includes(tag);
    setJournalState({
      sidebarOpen: true,
      selectedTags: active
        ? selectedTags.filter((entry) => entry !== tag)
        : [...selectedTags, tag],
    });
  };

  return (
    <RailDisclosure
      id="tags"
      icon={TagIcon}
      label="Tags"
      summary={page.tags.length > 0 ? page.tags.length : "none"}
    >
      {page.tags.length === 0 ? (
        <EmptyNote>This page has no tags yet.</EmptyNote>
      ) : (
        <div className="flex flex-wrap gap-1 px-1.5 pb-1">
          {page.tags.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggle(tag)}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full py-0.5 pl-2 pr-1.5",
                  "text-[11px] outline-none transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-ring/50",
                  active
                    ? "bg-primary/10 text-primary ring-1 ring-primary/30"
                    : "bg-background/60 text-foreground/70 ring-1 ring-border/50 hover:text-foreground",
                )}
              >
                <TagIcon className="size-3 opacity-60" />
                {tag}
              </button>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={() => setJournalState({ sidebarOpen: true })}
        className="mt-0.5 px-2 text-[10.5px] text-muted-foreground/50 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Filter the page list
      </button>
    </RailDisclosure>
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
    <RailDisclosure
      id="details"
      icon={Info}
      label="Details"
      summary={`${page.wordCount.toLocaleString("en-US")} words`}
    >
      <dl className="flex flex-col px-2 pb-1">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 py-0.5"
          >
            <dt className="text-[11px] text-muted-foreground/60">
              {row.label}
            </dt>
            <dd className="font-mono text-[10.5px] text-foreground/70">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </RailDisclosure>
  );
};

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  GitBranch,
  Info,
  List,
  MessageSquare,
  Tag as TagIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, formatDateAsAgo } from "@/lib/utils";
import { usePageMarkdown } from "@/lib/store/journal/content-store";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useJournalEditor } from "@/contexts/note-editor-context";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { readSessionData } from "@/lib/store/session/adapter";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import type { PageMeta } from "@/lib/store/journal/types";
import { RailDisclosure } from "./disclosure";
import { RailPeekSection } from "./peek-context";
import { RailShell, type RailTarget } from "./rail-shell";

interface Heading {
  level: 1 | 2 | 3;
  text: string;
}

/** Parse ATX headings outside fenced code, enough for an outline. */
const parseHeadings = (markdown: string): Heading[] => {
  const headings: Heading[] = [];
  let fenced = false;

  for (const line of markdown.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;

    const match = /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;

    headings.push({
      level: match[1].length as 1 | 2 | 3,
      text: match[2]
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`]/g, "")
        .trim(),
    });
  }

  return headings;
};

const useHeadings = (pageId: string): Heading[] => {
  const markdown = usePageMarkdown(pageId);
  return useMemo(() => parseHeadings(markdown ?? ""), [markdown]);
};

const EmptyNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-2 pb-1 text-[10.5px] leading-snug text-muted-foreground/60">
    {children}
  </p>
);

const Row: React.FC<{
  onClick?: () => void;
  active?: boolean;
  indent?: number;
  children: React.ReactNode;
  className?: string;
}> = ({ onClick, active, indent = 0, children, className }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={!onClick}
    style={{ paddingLeft: 8 + indent * 10 }}
    className={cn(
      "flex min-h-7 w-full items-center gap-2 rounded-md py-1 pr-2 text-left",
      "text-[11.5px] text-foreground/70 outline-none transition-colors",
      "hover:bg-accent/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none",
      active && "bg-accent/25 text-foreground",
      className,
    )}
  >
    {children}
  </button>
);

const ContentsSection: React.FC<{ pageId: string }> = ({ pageId }) => {
  const headings = useHeadings(pageId);
  const { editor } = useJournalEditor();
  const [active, setActive] = useState<number | null>(null);

  const jump = (index: number) => {
    setActive(index);
    const nodes = editor?.view.dom.querySelectorAll("h1, h2, h3");
    nodes?.[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <RailDisclosure
      id="contents"
      icon={List}
      label="Contents"
      summary={
        headings.length > 0 ? `${headings.length} headings` : "none"
      }
    >
      {headings.length === 0 ? (
        <EmptyNote>Add headings to outline the page here.</EmptyNote>
      ) : (
        <div className="flex flex-col">
          {headings.map((heading, index) => (
            <Row
              key={`${heading.text}-${index}`}
              active={active === index}
              indent={heading.level - 1}
              onClick={() => jump(index)}
              className="min-h-6 py-0.5"
            >
              <span className="truncate">{heading.text}</span>
              <span className="ml-auto shrink-0 font-mono text-[9.5px] text-muted-foreground/40">
                H{heading.level}
              </span>
            </Row>
          ))}
        </div>
      )}
    </RailDisclosure>
  );
};

interface Usage {
  id: string;
  title: string;
  updatedAt: number;
}

const usageCache = new Map<string, Usage[]>();

/**
 * Sessions that attached this page. There is no reverse index yet, so the
 * first look reads the session files in small batches and remembers the
 * answer; Refresh re-scans after a send.
 */
const usePageUsage = (pageId: string) => {
  const sessions = useSessionIndex((state) => state.sessions);
  const [items, setItems] = useState<Usage[] | null>(
    () => usageCache.get(pageId) ?? null,
  );
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (usageCache.has(pageId)) return;

    let cancelled = false;
    const metas = sessions.filter((meta) => !meta.readOnly);

    const scan = async () => {
      const hits: Usage[] = [];
      for (let index = 0; index < metas.length; index += 6) {
        const batch = metas.slice(index, index + 6);
        const found = await Promise.all(
          batch.map(async (meta): Promise<Usage | null> => {
            const cached = sessionDataStore.getState().cache[meta.id];
            const data = cached ?? (await readSessionData(meta.id));
            const used = data?.messages.some((message) =>
              message.refs?.some((ref) => ref.id === pageId),
            );
            return used
              ? {
                  id: meta.id,
                  title: meta.title,
                  updatedAt: meta.updatedAt,
                }
              : null;
          }),
        );
        if (cancelled) return;
        for (const hit of found) if (hit) hits.push(hit);
      }

      if (cancelled) return;
      const sorted = hits.sort((a, b) => b.updatedAt - a.updatedAt);
      usageCache.set(pageId, sorted);
      setItems(sorted);
    };

    void scan();
    return () => {
      cancelled = true;
    };
  }, [pageId, sessions, refreshKey]);

  const refresh = () => {
    usageCache.delete(pageId);
    setItems(null);
    setRefreshKey((value) => value + 1);
  };

  return { items, loading: items === null, refresh };
};

const UsedInSection: React.FC<{ pageId: string }> = ({ pageId }) => {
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

const RelatedSection: React.FC<{ page: PageMeta }> = ({ page }) => {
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

const TagsSection: React.FC<{ page: PageMeta }> = ({ page }) => {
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

const DetailsSection: React.FC<{ page: PageMeta }> = ({ page }) => {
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

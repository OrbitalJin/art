import { useMemo } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateAsAgo } from "@/lib/utils";
import {
  SidebarHead,
  SidebarSearch,
  SidebarSection,
  sidebarFooterClassName,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { filterMemories } from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type { Shard } from "@/lib/memory/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { KIND_LABELS, MODE_LABELS } from "./labels";

interface Props {
  query: string;
  onQueryChange: (query: string) => void;
  selectedId: string | null;
  onSelect: (item: Shard) => void;
  onAdd: () => void;
  onOpenSettings: () => void;
  onClose?: () => void;
}

const Meta: React.FC<{ item: Shard }> = ({ item }) => (
  <span className="mt-0.5 flex min-w-0 items-center gap-1 text-2xs text-muted-foreground/60">
    <span className="shrink-0">{KIND_LABELS[item.kind]}</span>
    <span aria-hidden>·</span>
    <span className="truncate">{formatDateAsAgo(item.updatedAt)}</span>
  </span>
);

const Row: React.FC<{
  item: Shard;
  active: boolean;
  onSelect: (item: Shard) => void;
}> = ({ item, active, onSelect }) => (
  <button
    type="button"
    onClick={() => onSelect(item)}
    aria-current={active ? "true" : undefined}
    className={cn(
      "flex min-w-0 flex-col rounded-[6px] px-2 py-1.5 text-left outline-none",
      "transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
      active && "bg-accent",
    )}
  >
    <span
      className={cn(
        "truncate text-xs leading-snug",
        item.status === "pending"
          ? "text-muted-foreground"
          : "text-foreground/85",
      )}
    >
      {item.statement}
    </span>
    <Meta item={item} />
  </button>
);

/**
 * The memory notebook's left page: search, review, pinned and recent. It is
 * the same panel grammar as Journal and Tasks, so the page feels found rather
 * than bolted on.
 */
export const MemorySidebar: React.FC<Props> = ({
  query,
  onQueryChange,
  selectedId,
  onSelect,
  onAdd,
  onOpenSettings,
  onClose,
}) => {
  const items = useMemoryStore((state) => state.items);
  const mode = useSettingsStore((state) => state.memoryMode);
  const ui = useUIStateStore((state) => state.memoryState);
  const setUI = useUIStateStore((state) => state.setMemoryState);

  const { pending, pinned, recent, results } = useMemo(() => {
    const visible = filterMemories(items, { query });
    const active = visible.filter((item) => item.status === "active");
    return {
      pending: items
        .filter((item) => item.status === "pending")
        .sort((a, b) => b.updatedAt - a.updatedAt),
      pinned: active.filter((item) => item.pinned),
      recent: active.filter((item) => !item.pinned),
      results: visible,
    };
  }, [items, query]);

  const searching = query.trim().length > 0;
  const rows = (list: Shard[]) =>
    list.map((item) => (
      <Row
        key={item.id}
        item={item}
        active={item.id === selectedId}
        onSelect={onSelect}
      />
    ));

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl">
      <SidebarHead label="Memory" onClose={onClose} />

      <SidebarSearch
        value={query}
        onChange={onQueryChange}
        placeholder="Search memory"
        onAdd={onAdd}
        addLabel="Add memory"
      />

      <div className="min-w-0 flex-1 overflow-hidden">
        <ScrollArea className="h-full scroll-fade-y [&>[data-slot=scroll-area-viewport]>div]:block!">
          <div className="flex min-w-0 flex-col pb-3">
            {searching ? (
              <SidebarSection
                title="Results"
                count={results.length}
                static
              >
                {results.length > 0 ? (
                  rows(results)
                ) : (
                  <p className="px-2 py-3 text-xs text-muted-foreground">
                    Nothing matches “{query}”.
                  </p>
                )}
              </SidebarSection>
            ) : (
              <>
                {pending.length > 0 ? (
                  <SidebarSection
                    title="Needs review"
                    count={pending.length}
                    open={ui.reviewOpen}
                    setOpen={(open) => setUI({ reviewOpen: open })}
                  >
                    {rows(pending.slice(0, 3))}
                  </SidebarSection>
                ) : null}

                {pinned.length > 0 ? (
                  <SidebarSection
                    title="Pinned"
                    count={pinned.length}
                    open={ui.pinnedOpen}
                    setOpen={(open) => setUI({ pinnedOpen: open })}
                  >
                    {rows(pinned)}
                  </SidebarSection>
                ) : null}

                {recent.length > 0 ? (
                  <SidebarSection
                    title="Recent"
                    count={recent.length}
                    open={ui.recentOpen}
                    setOpen={(open) => setUI({ recentOpen: open })}
                  >
                    {rows(recent)}
                  </SidebarSection>
                ) : null}

                {items.length === 0 ? (
                  <div className="flex items-center justify-center px-3 pt-[45%] text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Search strokeWidth={1.75} className="size-3" />
                      No memories yet
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </ScrollArea>
      </div>

      <div className={sidebarFooterClassName}>
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            mode === "off" ? "bg-muted-foreground/30" : "bg-emerald-500",
          )}
        />
        <span className="shrink-0">{MODE_LABELS[mode]}</span>
        <span className="min-w-0 truncate text-muted-foreground/55">
          {items.length} {items.length === 1 ? "memory" : "memories"}
        </span>
        <button
          type="button"
          onClick={onOpenSettings}
          className="ml-auto shrink-0 text-2xs text-muted-foreground/70 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          Settings
        </button>
      </div>
    </div>
  );
};

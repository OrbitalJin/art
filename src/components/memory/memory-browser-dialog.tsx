import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { filterMemories, relatedMemories, sourceHref, sourceLabel } from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type { Shard } from "@/lib/memory/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn, formatDateAsAgo } from "@/lib/utils";
import { draftFromForm, patchFromForm, type MemoryFormValues } from "./form";
import { MemoryFormPage } from "./memory-form-page";
import { IMPORTANCE_LABELS, KIND_LABELS, MODE_LABELS } from "./labels";

type MemoryView = "all" | "pinned" | "review";

const LOADING_DELAY_MS = 200;
const EMPTY_COPY = "Select a memory to see where it came from and how it is recalled.";

const dateLabel = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const quoteOf = (item: Shard): string | undefined =>
  item.evidence?.find((entry) => entry.quote)?.quote;

const usageLabel = (item: Shard): string =>
  item.useCount > 0 ? `used ${item.useCount}×` : "never used";

const keepMemory = (item: Shard) => {
  useMemoryStore.getState().promote(item.id, undefined, Date.now());
  toast("Memory kept");
};

const dismissMemory = (item: Shard) => {
  useMemoryStore
    .getState()
    .dismiss(item.id, Date.now(), "Dismissed in review");
  toast("Pending memory dismissed");
};

const GroupLabel: React.FC<{ label: string; count: number }> = ({
  label,
  count,
}) => (
  <div className="flex h-9 items-center gap-1.5 px-2 pt-2.5 text-[10.5px] font-[500] tracking-[0.012em] text-muted-foreground/75">
    <span>{label}</span>
    <span className="font-mono text-[9.5px] font-normal text-muted-foreground/50">
      {count}
    </span>
  </div>
);

const tabClassName = (
  active: boolean,
  review = false,
  alert = false,
): string =>
  cn(
    "inline-flex items-center gap-1 rounded-sm text-[11.6px] font-[500] tracking-[-0.004em] whitespace-nowrap outline-none transition-colors",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
    review && (active || alert)
      ? active
        ? "text-amber-700 dark:text-amber-300"
        : "text-amber-700/70 hover:text-amber-700 dark:text-amber-300/70 dark:hover:text-amber-200"
      : active
        ? "text-foreground"
        : "text-muted-foreground/70 hover:text-foreground/85",
  );

const countClassName = (
  active: boolean,
  review = false,
  alert = false,
): string =>
  cn(
    "ml-px mt-px font-mono text-[9.2px] font-normal",
    review && (active || alert)
      ? active
        ? "text-amber-600/80 dark:text-amber-300/75"
        : "text-amber-700/55 dark:text-amber-300/50"
      : active
        ? "text-muted-foreground/80"
        : "text-muted-foreground/50",
  );

const actionClassName =
  "rounded-sm py-0.5 text-[11.1px] font-[500] leading-[1.3] tracking-[-0.002em] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50";

/**
 * Memory's browser is a dialog, not a page. It mounts fresh each time it opens
 * so a command-palette request can seed it once without syncing effects.
 */
export const MemoryBrowserDialog = () => {
  const open = useUIStateStore((state) => state.memoryDialogOpen);
  return open ? <MemoryBrowserDialogInstance /> : null;
};

const MemoryBrowserDialogInstance = () => {
  const items = useMemoryStore((state) => state.items);
  const hydrated = useMemoryStore((state) => state.hydrated);
  const hydrationError = useMemoryStore((state) => state.hydrationError);

  const memoryMode = useSettingsStore((state) => state.memoryMode);
  const setMemoryMode = useSettingsStore((state) => state.setMemoryMode);

  const setMemoryDialogOpen = useUIStateStore(
    (state) => state.setMemoryDialogOpen,
  );
  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const setSettingsSection = useUIStateStore(
    (state) => state.setSettingsSection,
  );

  const [initialRequest] = useState(
    () => useUIStateStore.getState().memoryDialogRequest,
  );
  const startsComposing = initialRequest?.compose === "remember";

  const [query, setQuery] = useState("");
  const [view, setView] = useState<MemoryView>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(startsComposing);
  const [editing, setEditing] = useState<Shard | null>(null);
  const [prefill, setPrefill] = useState(initialRequest?.prefill ?? "");
  const [forgetTarget, setForgetTarget] = useState<Shard | null>(null);
  const [showLoading, setShowLoading] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Warm starts hydrate before paint. Only show the spinner once hydration is
  // genuinely slow, so opening the dialog never flashes a loader.
  useEffect(() => {
    if (hydrated) return;
    const timer = setTimeout(() => setShowLoading(true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [hydrated]);

  const counts = useMemo(() => {
    let active = 0;
    let pinned = 0;
    let pending = 0;
    for (const item of items) {
      if (item.status === "pending") pending += 1;
      if (item.status === "active") {
        active += 1;
        if (item.pinned) pinned += 1;
      }
    }
    return { active, pinned, pending };
  }, [items]);

  const visibleActive = useMemo(
    () =>
      filterMemories(items, { query }).filter(
        (item) => item.status === "active",
      ),
    [items, query],
  );

  const visiblePending = useMemo(
    () =>
      filterMemories(items, { filter: "pending", query }).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      ),
    [items, query],
  );

  const pinned = visibleActive.filter((item) => item.pinned);
  const recent = visibleActive.filter((item) => !item.pinned);
  const selectable =
    view === "review" ? visiblePending : view === "pinned" ? pinned : visibleActive;

  // Selection is a preference, not a second copy of the list: if the chosen
  // item is filtered out, fall back to the first item the current view shows.
  const selected =
    selectable.find((item) => item.id === selectedId) ?? selectable[0] ?? null;

  const related =
    selected && selected.status === "active"
      ? relatedMemories(items, selected).slice(0, 3)
      : [];

  const close = () => setMemoryDialogOpen(false);

  const selectView = (next: MemoryView) => {
    setView(next);
    setQuery("");
  };

  const selectRelated = (item: Shard) => {
    setView("all");
    setQuery("");
    setSelectedId(item.id);
  };

  const openAdd = () => {
    setEditing(null);
    setPrefill("");
    setFormOpen(true);
  };

  const openEdit = (item: Shard) => {
    setEditing(item);
    setPrefill("");
    setFormOpen(true);
  };

  const openSettings = () => {
    close();
    setSettingsSection("memory");
    setSettingsDialogOpen(true);
  };

  const submitForm = (values: MemoryFormValues): string | null => {
    const store = useMemoryStore.getState();
    const now = Date.now();

    if (editing) {
      const result = store.update(editing.id, patchFromForm(values), now);
      if (!result.ok) return result.error;
      if (editing.status === "pending") store.promote(editing.id, undefined, now);
      setFormOpen(false);
      return null;
    }

    const result = store.save(
      { ...draftFromForm(values), source: { manual: true } },
      { mode: "auto", now },
    );
    if (!result.ok) return result.error;
    // Adding by hand is already the user's judgement, so never leave it pending.
    if (result.status !== "active") store.promote(result.item.id, undefined, now);
    setView("all");
    setQuery("");
    setSelectedId(result.item.id);
    setFormOpen(false);
    return null;
  };

  const togglePin = (item: Shard) => {
    const result = useMemoryStore
      .getState()
      .update(item.id, { pinned: !item.pinned }, Date.now());
    if (!result.ok) toast.error(result.error);
  };

  const confirmForget = () => {
    if (!forgetTarget) return;
    const snapshot = forgetTarget;
    useMemoryStore.getState().forget(snapshot.id);
    setForgetTarget(null);
    toast("Memory forgotten", {
      action: {
        label: "Undo",
        onClick: () => useMemoryStore.getState().restore([snapshot]),
      },
    });
  };

  const moveRowFocus = (
    event: ReactKeyboardEvent<HTMLElement>,
    direction: 1 | -1 | "first" | "last",
  ) => {
    const rows = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-memory-row]") ?? [],
    );
    if (!rows.length) return;
    const current = rows.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (direction === "first") next = 0;
    else if (direction === "last") next = rows.length - 1;
    else next = current === -1 ? 0 : current + direction;
    if (next < 0 || next >= rows.length) return;
    event.preventDefault();
    rows[next]?.focus();
  };

  const onListKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") moveRowFocus(event, 1);
    else if (event.key === "ArrowUp") moveRowFocus(event, -1);
    else if (event.key === "Home") moveRowFocus(event, "first");
    else if (event.key === "End") moveRowFocus(event, "last");
  };

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "ArrowDown") return;
    const first = listRef.current?.querySelector<HTMLElement>(
      "[data-memory-row]",
    );
    if (!first) return;
    event.preventDefault();
    first.focus();
  };

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (formOpen) {
      // Esc leaves the form page without closing the Memory dialog itself.
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setFormOpen(false);
      }
      return;
    }
    if (view !== "review" || !selected || selected.status !== "pending") return;
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable=true]")) return;
    const key = event.key.toLowerCase();
    if (key === "k") {
      event.preventDefault();
      keepMemory(selected);
    } else if (key === "d") {
      event.preventDefault();
      dismissMemory(selected);
    }
  };

  const renderActiveRow = (item: Shard) => {
    const isSelected = selected?.id === item.id;
    return (
      <button
        key={item.id}
        type="button"
        aria-current={isSelected ? "true" : undefined}
        data-memory-row
        onClick={() => setSelectedId(item.id)}
        onFocus={() => setSelectedId(item.id)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          openEdit(item);
        }}
        className={cn(
          "flex w-full flex-col rounded-lg px-2 pb-2.5 pt-2 text-left outline-none transition-colors",
          "focus-visible:ring-2 focus-visible:ring-ring/50",
          isSelected
            ? "bg-foreground/[0.06]"
            : "hover:bg-foreground/[0.03]",
        )}
      >
        <span
          className={cn(
            "line-clamp-2 text-[12.4px] font-[505] leading-[1.42] tracking-[-0.005em]",
            isSelected ? "text-foreground" : "text-foreground/85",
          )}
        >
          {item.statement}
        </span>
        {item.detail ? (
          <span className="mt-0.5 truncate text-[10.9px] leading-[1.45] text-muted-foreground/75">
            {item.detail}
          </span>
        ) : null}
        <span className="mt-1.5 flex min-w-0 items-center gap-1 text-[10px] leading-[1.3] text-muted-foreground/60">
          <span className="truncate">{KIND_LABELS[item.kind]}</span>
          <span className="flex-none text-muted-foreground/35">·</span>
          <span className="truncate">{sourceLabel(item)}</span>
          <span className="flex-none text-muted-foreground/35">·</span>
          <span className="flex-none">{usageLabel(item)}</span>
          <span className="ml-auto flex-none tabular-nums text-muted-foreground/55">
            {formatDateAsAgo(item.updatedAt)}
          </span>
        </span>
      </button>
    );
  };

  const renderReviewItem = (item: Shard) => {
    const isSelected = selected?.id === item.id;
    const quote = quoteOf(item);
    return (
      <div
        key={item.id}
        className={cn(
          "flex flex-col rounded-lg px-2 pb-2.5 pt-3 transition-colors",
          isSelected ? "bg-foreground/[0.06]" : "hover:bg-foreground/[0.03]",
        )}
      >
        <button
          type="button"
          aria-current={isSelected ? "true" : undefined}
          data-memory-row
          onClick={() => setSelectedId(item.id)}
          onFocus={() => setSelectedId(item.id)}
          className="flex w-full flex-col rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span
            className={cn(
              "line-clamp-2 text-[12.4px] font-[505] leading-[1.42] tracking-[-0.005em]",
              isSelected ? "text-foreground" : "text-foreground/85",
            )}
          >
            {item.statement}
          </span>
          <span className="mt-1 flex min-w-0 items-center gap-1 text-[10px] leading-[1.3] text-muted-foreground/60">
            <span className="flex-none">{KIND_LABELS[item.kind]}</span>
            <span className="flex-none text-muted-foreground/35">·</span>
            <span className="truncate">{item.subject ?? sourceLabel(item)}</span>
            <span className="flex-none text-muted-foreground/35">·</span>
            <span className="flex-none tabular-nums">
              {formatDateAsAgo(item.updatedAt)}
            </span>
          </span>
          {quote ? (
            <span className="mt-1.5 text-[11.2px] leading-[1.56] text-foreground/75">
              <span className="mr-1 text-muted-foreground/60">You said</span>
              {`“${quote}”`}
            </span>
          ) : null}
        </button>
        <div className="mt-2 flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => dismissMemory(item)}
            className={cn(actionClassName, "text-muted-foreground/80 hover:text-foreground")}
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={() => openEdit(item)}
            className={cn(actionClassName, "text-muted-foreground/80 hover:text-foreground")}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => keepMemory(item)}
            className={cn(
              actionClassName,
              "ml-auto font-[560] text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200",
            )}
          >
            Keep
          </button>
        </div>
      </div>
    );
  };

  const emptyCopy: { title: string; body: string; action?: string } = (() => {
    if (view === "review") {
      if (query.trim()) {
        return {
          title: `No pending memories match “${query.trim()}”.`,
          body: "",
        };
      }
      return {
        title: "Nothing to review.",
        body: "New captures land here when they need you.",
      };
    }
    if (query.trim()) {
      return {
        title: `No memories match “${query.trim()}”.`,
        body: "Try a shorter search, or clear it to see everything.",
        action: "Clear search",
      };
    }
    if (view === "pinned") {
      return {
        title: "No pinned memories.",
        body: "Pin a memory to keep it within reach.",
      };
    }
    if (counts.active === 0 && counts.pending > 0) {
      return {
        title: "Nothing active yet.",
        body: "Memories waiting for review will show up here once you keep them.",
      };
    }
    return {
      title: "Nothing remembered yet.",
      body: "Memories appear when you tell Art something worth keeping.",
      action: "Add the first memory",
    };
  })();

  const hasListContent =
    view === "review"
      ? visiblePending.length > 0
      : view === "pinned"
        ? pinned.length > 0
        : visibleActive.length > 0;

  const selectedQuote = selected ? quoteOf(selected) : undefined;
  const selectedHref = selected ? sourceHref(selected) : null;
  const selectedTags = selected?.tags.join(" · ");

  const facts: [string, string][] = selected
    ? [
        [
          "Recall",
          selected.useCount === 0 ? "Not used yet" : `${selected.useCount} times`,
        ],
        [
          "Last used",
          selected.lastUsedAt ? formatDateAsAgo(selected.lastUsedAt) : "Never",
        ],
        ["Importance", IMPORTANCE_LABELS[selected.importance]],
        ["Added", dateLabel.format(selected.createdAt)],
        ["Updated", formatDateAsAgo(selected.updatedAt)],
        selected.expiresAt
          ? ["Expires", dateLabel.format(selected.expiresAt)]
          : ["Scope", "Global"],
      ]
    : [];

  const selectedState = selected
    ? selected.status === "pending"
      ? "Waiting for review"
      : selected.pinned
        ? "Pinned"
        : null
    : null;

  return (
    <>
      <Dialog open onOpenChange={(next) => (next ? undefined : close())}>
        <DialogContent
          showCloseButton={false}
          onKeyDown={onDialogKeyDown}
          className={cn(
            "flex max-h-[calc(100dvh-2rem)] w-full flex-col gap-0 overflow-hidden rounded-[15px] border border-border/80 bg-card p-0 text-sm shadow-2xl sm:max-w-[668px]",
            formOpen ? "h-auto" : "h-[592px]",
          )}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Memory</DialogTitle>
            <DialogDescription>
              Browse, review, and edit what Art remembers about you.
            </DialogDescription>
          </DialogHeader>

          {formOpen ? (
            <MemoryFormPage
              key={editing?.id ?? "new"}
              item={editing}
              prefill={prefill}
              onBack={() => setFormOpen(false)}
              onClose={close}
              onSubmit={submitForm}
            />
          ) : (
            <>
          <header className="flex h-[52px] flex-none items-center pr-2 pl-[18px]">
            <span className="flex-none text-[13px] font-[580] tracking-[-0.012em] text-foreground">
              Memory
            </span>
            <span aria-hidden className="mx-[13px] h-3.5 w-px flex-none bg-border/80" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder="Search memories…"
              aria-label="Search memories"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              className="h-full min-w-0 flex-1 bg-transparent pr-3 text-[12.5px] tracking-[-0.003em] text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-7 flex-none items-center rounded-md px-2 text-[11.5px] font-[540] tracking-[-0.003em] text-foreground/90 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              Add memory
            </button>
            <button
              type="button"
              aria-label="Close memory"
              onClick={close}
              className="ml-0.5 inline-flex size-7 flex-none items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <X className="size-3.5" strokeWidth={1.75} />
            </button>
          </header>

          <nav
            aria-label="Memory views"
            className="-mt-0.5 flex h-9 flex-none items-stretch gap-[19px] border-b border-border/60 px-[18px]"
          >
            <button
              type="button"
              aria-pressed={view === "all"}
              onClick={() => selectView("all")}
              className={tabClassName(view === "all")}
            >
              All
              <span className={countClassName(view === "all")}>{counts.active}</span>
            </button>
            <button
              type="button"
              aria-pressed={view === "pinned"}
              onClick={() => selectView("pinned")}
              className={tabClassName(view === "pinned")}
            >
              Pinned
              <span className={countClassName(view === "pinned")}>{counts.pinned}</span>
            </button>
            <button
              type="button"
              aria-pressed={view === "review"}
              onClick={() => selectView("review")}
              className={tabClassName(view === "review", true, counts.pending > 0)}
            >
              Needs review
              <span
                className={countClassName(
                  view === "review",
                  true,
                  counts.pending > 0,
                )}
              >
                {counts.pending}
              </span>
            </button>

            <div className="ml-auto flex flex-none items-center gap-4">
              <button
                type="button"
                onClick={openSettings}
                className="rounded-sm text-[11.2px] font-[450] tracking-[-0.002em] text-muted-foreground/75 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                Settings
              </button>
              <label className="flex items-center gap-2 text-[10.8px] font-[500] tracking-[0.01em] text-muted-foreground">
                <Switch
                  checked={memoryMode !== "off"}
                  onCheckedChange={(checked) =>
                    setMemoryMode(checked ? "auto" : "off")
                  }
                  aria-label="Memory on"
                />
                <span className="min-w-[15px] leading-none">
                  {memoryMode === "off" ? "Off" : "On"}
                </span>
              </label>
            </div>
          </nav>

          {hydrationError ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <p className="text-xs font-medium text-foreground">
                Memory could not load
              </p>
              <p className="max-w-xs text-[11.5px] leading-relaxed text-muted-foreground">
                {hydrationError}
              </p>
              <button
                type="button"
                onClick={() => void useMemoryStore.persist.rehydrate()}
                className="mt-1 text-[11.5px] font-medium text-foreground/80 underline decoration-border underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                Try again
              </button>
            </div>
          ) : !hydrated ? (
            showLoading ? (
              <div className="flex min-h-0 flex-1 items-center justify-center gap-2 text-muted-foreground">
                <Spinner className="size-4" />
                <span className="text-xs">Loading memory…</span>
              </div>
            ) : null
          ) : (
            <div className="flex min-h-0 flex-1">
              <div className="relative flex min-w-0 flex-1 flex-col sm:flex-[0_0_48%] sm:max-w-[360px]">
                <div
                  ref={listRef}
                  role="region"
                  aria-label="Memories"
                  onKeyDown={onListKeyDown}
                  className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {view !== "review" &&
                  query.trim() === "" &&
                  counts.pending > 0 ? (
                    <div className="mx-2 mt-2.5 flex h-7 items-center gap-1.5 text-[11.2px] tracking-[0.001em] text-amber-700 dark:text-amber-300/85">
                      <span
                        aria-hidden
                        className="size-1 flex-none rounded-full bg-amber-500"
                      />
                      <span>
                        {counts.pending}{" "}
                        {counts.pending === 1
                          ? "memory needs review"
                          : "memories need review"}
                      </span>
                      <button
                        type="button"
                        onClick={() => selectView("review")}
                        className="ml-auto rounded-sm text-[10.8px] font-[550] text-amber-700 outline-none transition-colors hover:text-amber-800 focus-visible:ring-2 focus-visible:ring-ring/50 dark:text-amber-300 dark:hover:text-amber-200"
                      >
                        Review
                      </button>
                    </div>
                  ) : null}

                  {hasListContent ? (
                    view === "review" ? (
                      <>
                        <GroupLabel label="Needs review" count={visiblePending.length} />
                        <p className="mx-2 mb-2 text-[11.1px] leading-[1.58] text-muted-foreground/75">
                          Art wrote these down, but hasn't used them yet.{" "}
                          <span className="font-[530] text-foreground/75">
                            Nothing is recalled until you keep it.
                          </span>
                        </p>
                        {visiblePending.map(renderReviewItem)}
                      </>
                    ) : (
                      <>
                        {pinned.length > 0 ? (
                          <>
                            <GroupLabel label="Pinned" count={pinned.length} />
                            {pinned.map(renderActiveRow)}
                          </>
                        ) : null}
                        {recent.length > 0 ? (
                          <>
                            <GroupLabel label="Recent" count={recent.length} />
                            {recent.map(renderActiveRow)}
                          </>
                        ) : null}
                      </>
                    )
                  ) : (
                    <div className="flex flex-col items-start gap-1.5 px-2 pt-9">
                      <p className="text-xs text-foreground/85">
                        {emptyCopy.title}
                      </p>
                      {emptyCopy.body ? (
                        <p className="max-w-[260px] text-[11.5px] leading-relaxed text-muted-foreground/75">
                          {emptyCopy.body}
                        </p>
                      ) : null}
                      {emptyCopy.action ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (query.trim()) {
                              setQuery("");
                              searchRef.current?.focus();
                            } else {
                              openAdd();
                            }
                          }}
                          className="mt-1 rounded-sm text-[11.5px] font-medium text-foreground/80 underline decoration-border underline-offset-4 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          {emptyCopy.action}
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-card to-transparent"
                />
              </div>

              <aside
                aria-label="Memory details"
                className="hidden min-w-0 flex-1 flex-col overflow-y-auto border-l border-border/60 px-5 pb-3 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex"
              >
                {selected ? (
                  <>
                    <div className="flex-none font-mono text-[9.5px] tracking-[0.025em] text-muted-foreground/75">
                      {KIND_LABELS[selected.kind]}
                      {selectedState ? (
                        <>
                          <span className="mx-1 text-muted-foreground/35">·</span>
                          <span className="text-amber-700 dark:text-amber-300">
                            {selectedState}
                          </span>
                        </>
                      ) : null}
                    </div>

                    <h2 className="mt-2 flex-none text-balance text-[19px] font-[560] leading-[1.29] tracking-[-0.02em] text-foreground">
                      {selected.statement}
                    </h2>
                    {selected.detail ? (
                      <p className="mt-2 flex-none text-[11.5px] leading-[1.62] tracking-[0.001em] text-muted-foreground">
                        {selected.detail}
                      </p>
                    ) : null}
                    {selectedTags ? (
                      <div className="mt-2 flex-none text-[10.4px] leading-[1.4] tracking-[0.012em] text-muted-foreground/70">
                        {selectedTags}
                      </div>
                    ) : null}

                    <section className="mt-[15px] flex-none">
                      <div className="mb-1.5 font-mono text-[9.5px] tracking-[0.01em] text-muted-foreground/55">
                        Source
                      </div>
                      {selectedQuote ? (
                        <p className="text-[11.8px] leading-[1.56] tracking-[0.001em] text-foreground/80">
                          <span className="mr-1 text-muted-foreground/60">
                            You said
                          </span>
                          {`“${selectedQuote}”`}
                        </p>
                      ) : null}
                      {selectedHref ? (
                        <Link
                          to={selectedHref}
                          onClick={close}
                          className={cn(
                            "inline-block text-[10.4px] text-muted-foreground/80 underline decoration-border underline-offset-[3px] outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
                            selectedQuote && "mt-1",
                          )}
                        >
                          {sourceLabel(selected)}
                        </Link>
                      ) : (
                        <span
                          className={cn(
                            "inline-block text-[10.4px] text-muted-foreground/65",
                            selectedQuote && "mt-1",
                          )}
                        >
                          {sourceLabel(selected)}
                        </span>
                      )}
                    </section>

                    <dl className="mt-[15px] grid flex-none grid-cols-3 gap-x-2.5 gap-y-2">
                      {facts.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="font-mono text-[9.3px] leading-[1.2] tracking-[0.005em] text-muted-foreground/55">
                            {label}
                          </dt>
                          <dd className="mt-0.5 truncate text-[10.8px] font-[470] leading-[1.3] tracking-[-0.002em] text-foreground/80">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    {related.length > 0 ? (
                      <section className="mt-[15px] flex-none">
                        <div className="mb-1 font-mono text-[9.5px] tracking-[0.01em] text-muted-foreground/55">
                          Related
                        </div>
                        {related.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            title={entry.statement}
                            onClick={() => selectRelated(entry)}
                            className="block w-full truncate rounded-sm py-1 text-left text-[11.1px] leading-[1.4] tracking-[-0.001em] text-foreground/75 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            {entry.statement}
                          </button>
                        ))}
                      </section>
                    ) : null}

                    <div className="mt-auto flex flex-none items-center gap-[18px] pt-2.5">
                      {selected.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => dismissMemory(selected)}
                            className={cn(
                              actionClassName,
                              "text-muted-foreground/80 hover:text-foreground",
                            )}
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(selected)}
                            className={cn(
                              actionClassName,
                              "text-muted-foreground/80 hover:text-foreground",
                            )}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => keepMemory(selected)}
                            className={cn(
                              actionClassName,
                              "ml-auto font-[560] text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200",
                            )}
                          >
                            Keep memory
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => togglePin(selected)}
                            className={cn(
                              actionClassName,
                              "text-muted-foreground/80 hover:text-foreground",
                            )}
                          >
                            {selected.pinned ? "Unpin" : "Pin"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(selected)}
                            className={cn(
                              actionClassName,
                              "text-muted-foreground/80 hover:text-foreground",
                            )}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setForgetTarget(selected)}
                            className={cn(
                              actionClassName,
                              "ml-auto text-destructive/80 hover:text-destructive",
                            )}
                          >
                            Forget
                          </button>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex min-h-0 flex-1 items-center justify-center px-2 text-center">
                    <p className="max-w-[250px] text-[11.5px] leading-relaxed text-muted-foreground/70">
                      {view === "review" && !query.trim()
                        ? "Nothing is waiting. New captures land here when they need you."
                        : EMPTY_COPY}
                    </p>
                  </div>
                )}
              </aside>
            </div>
          )}

          <footer className="flex h-[34px] flex-none items-center justify-between gap-3 border-t border-border/60 bg-background/20 px-4 font-mono text-[9.2px] tracking-[0.02em] text-muted-foreground/60">
            <span className="truncate">
              <span className="font-[500] text-muted-foreground/85">
                {MODE_LABELS[memoryMode]}
              </span>{" "}
              · {counts.active + counts.pending}{" "}
              {counts.active + counts.pending === 1 ? "memory" : "memories"}
              {counts.pending > 0 ? ` · ${counts.pending} pending` : ""}
            </span>
            <span className="hidden flex-none items-center gap-3 sm:inline-flex">
              {view === "review" ? (
                <>
                  <span>↑↓ browse</span>
                  <span>k keep</span>
                  <span>d dismiss</span>
                  <span>esc close</span>
                </>
              ) : (
                <>
                  <span>↑↓ browse</span>
                  <span>↵ edit</span>
                  <span>esc close</span>
                </>
              )}
            </span>
          </footer>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={forgetTarget !== null}
        onOpenChange={(open) => {
          if (!open) setForgetTarget(null);
        }}
        title="Forget this memory?"
        description={
          forgetTarget
            ? `Art will stop using “${forgetTarget.statement}”. You can undo this right after.`
            : ""
        }
        confirmLabel="Forget"
        onConfirm={confirmForget}
      />
    </>
  );
};

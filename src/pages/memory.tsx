import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MemoryHeader } from "@/components/memory/memory-header";
import { MemoryFilters } from "@/components/memory/memory-filters";
import { MemoryReviewQueue } from "@/components/memory/memory-review-queue";
import { MemoryList } from "@/components/memory/memory-list";
import {
  MemoryInspector,
  MemoryInspectorEmpty,
} from "@/components/memory/memory-inspector";
import { MemorySettingsStrip } from "@/components/memory/memory-settings-strip";
import { MemoryDialog } from "@/components/memory/memory-dialog";
import {
  MemoryEmptyLibrary,
  MemoryError,
  MemoryFilteredEmpty,
  MemoryLoading,
} from "@/components/memory/memory-states";
import {
  draftFromForm,
  patchFromForm,
  type MemoryFormValues,
} from "@/components/memory/form";
import {
  memoryCounts,
  filterMemories,
  relatedMemories,
  type MemoryFilter,
} from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type { MemoryItem } from "@/lib/memory/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

const LOADING_DELAY_MS = 200;

export const Memory = () => {
  const items = useMemoryStore((state) => state.items);
  const hydrated = useMemoryStore((state) => state.hydrated);
  const hydrationError = useMemoryStore((state) => state.hydrationError);

  const mode = useSettingsStore((state) => state.memoryMode);
  const setMemoryMode = useSettingsStore((state) => state.setMemoryMode);
  const sensitive = useSettingsStore((state) => state.memorySensitive);
  const newSessions = useSettingsStore((state) => state.memoryNewSessions);
  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MemoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MemoryItem | null>(null);
  const [prefill, setPrefill] = useState("");
  const [forgetTarget, setForgetTarget] = useState<MemoryItem | null>(null);
  const [showLoading, setShowLoading] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Warm starts hydrate before paint. A spinner that appears for 20ms reads as
  // a flicker, so only show loading once hydration is genuinely slow.
  useEffect(() => {
    if (hydrated) return;
    const timer = setTimeout(() => setShowLoading(true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [hydrated]);

  // The palette can ask for a pre-filled add, or for the search box.
  useEffect(() => {
    const compose = searchParams.get("compose");
    const search = searchParams.get("search");
    if (search === "focus") searchRef.current?.focus();
    if (compose === "remember") {
      // The palette writes its request into the URL; this effect is the
      // subscription that turns it into dialog state, so it is not derived.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEditing(null);
      setPrefill(searchParams.get("prefill") ?? "");
      setDialogOpen(true);
    }
    if (compose || search) {
      const next = new URLSearchParams(searchParams);
      next.delete("compose");
      next.delete("prefill");
      next.delete("search");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const counts = useMemo(() => memoryCounts(items), [items]);
  const visible = useMemo(
    () => filterMemories(items, { query, filter }),
    [items, query, filter],
  );
  const pending = useMemo(
    () => filterMemories(items, { filter: "pending" }),
    [items],
  );
  const selected = useMemo(
    () => (selectedId ? (items.find((item) => item.id === selectedId) ?? null) : null),
    [items, selectedId],
  );
  const related = useMemo(
    () => (selected ? relatedMemories(items, selected) : []),
    [items, selected],
  );

  const openAdd = () => {
    setEditing(null);
    setPrefill("");
    setDialogOpen(true);
  };

  const openEdit = (item: MemoryItem) => {
    setEditing(item);
    setPrefill("");
    setDialogOpen(true);
  };

  const submitForm = (values: MemoryFormValues): string | null => {
    const store = useMemoryStore.getState();
    const now = Date.now();

    if (editing) {
      const result = store.update(editing.id, patchFromForm(values), now);
      if (!result.ok) return result.error;
      if (editing.status === "pending") store.promote(editing.id, undefined, now);
      return null;
    }

    const result = store.save(
      { ...draftFromForm(values), source: { manual: true } },
      { mode: "auto", now },
    );
    if (!result.ok) return result.error;
    // Adding by hand is already the user's judgement, so never leave it pending.
    if (result.status !== "active") store.promote(result.item.id, undefined, now);
    setSelectedId(result.item.id);
    return null;
  };

  const togglePin = (item: MemoryItem) => {
    const result = useMemoryStore
      .getState()
      .update(item.id, { pinned: !item.pinned }, Date.now());
    if (!result.ok) toast.error(result.error);
  };

  const keep = (item: MemoryItem) => {
    useMemoryStore.getState().promote(item.id, undefined, Date.now());
    toast("Memory kept");
  };

  const dismiss = (item: MemoryItem) => {
    useMemoryStore
      .getState()
      .dismiss(item.id, Date.now(), "Dismissed in review");
    toast("Pending memory dismissed");
  };

  const confirmForget = () => {
    if (!forgetTarget) return;
    const snapshot = forgetTarget;
    useMemoryStore.getState().forget(snapshot.id);
    if (selectedId === snapshot.id) setSelectedId(null);
    setForgetTarget(null);
    toast("Memory forgotten", {
      action: {
        label: "Undo",
        onClick: () => useMemoryStore.getState().restore([snapshot]),
      },
    });
  };

  const clearFilters = () => {
    setQuery("");
    setFilter("all");
  };

  const showReview = pending.length > 0 && (filter === "all" || filter === "pending");

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-3 px-4 pt-4 pb-2">
        <MemoryHeader
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
          mode={mode}
          onModeChange={setMemoryMode}
          pendingCount={counts.pending}
          onAdd={openAdd}
        />

        <MemorySettingsStrip
          mode={mode}
          sensitive={sensitive}
          newSessions={newSessions}
          onOpenSettings={() => setSettingsDialogOpen(true)}
        />

        <MemoryFilters filter={filter} onChange={setFilter} counts={counts} />

        <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto">
            {hydrationError ? (
              <MemoryError
                message={hydrationError}
                onRetry={() => void useMemoryStore.persist.rehydrate()}
              />
            ) : !hydrated ? (
              showLoading ? <MemoryLoading /> : null
            ) : items.length === 0 ? (
              <MemoryEmptyLibrary onAdd={openAdd} />
            ) : (
              <>
                {showReview ? (
                  <MemoryReviewQueue
                    items={pending}
                    onKeep={keep}
                    onEdit={openEdit}
                    onDismiss={dismiss}
                  />
                ) : null}

                {visible.length === 0 ? (
                  <MemoryFilteredEmpty
                    filter={filter}
                    query={query}
                    onClear={clearFilters}
                  />
                ) : (
                  <MemoryList
                    items={visible}
                    selectedId={selectedId}
                    onSelect={(item) => setSelectedId(item.id)}
                    onEdit={openEdit}
                    onPin={togglePin}
                    onForget={setForgetTarget}
                  />
                )}
              </>
            )}
          </div>

          <div className="min-w-0 shrink-0 lg:w-80 lg:overflow-y-auto">
            {selected ? (
              <MemoryInspector
                item={selected}
                related={related}
                onSelectRelated={(item) => setSelectedId(item.id)}
                onPin={() => togglePin(selected)}
                onEdit={() => openEdit(selected)}
                onForget={() => setForgetTarget(selected)}
              />
            ) : (
              <MemoryInspectorEmpty />
            )}
          </div>
        </div>
      </div>

      <MemoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        item={editing}
        prefill={prefill}
        onSubmit={submitForm}
      />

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
    </div>
  );
};

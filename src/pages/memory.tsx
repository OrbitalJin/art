import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FeatureSidebar } from "@/components/ui/feature-sidebar";
import { RailShell } from "@/components/rail/rail-shell";
import { MemorySidebar } from "@/components/memory/memory-sidebar";
import { MemoryStream } from "@/components/memory/memory-stream";
import {
  MemoryRailPeek,
  MemoryRailStack,
} from "@/components/memory/memory-rail";
import { memoryRailTargets } from "@/components/memory/memory-rail-targets";
import { MemoryDialog } from "@/components/memory/memory-dialog";
import { MemoryError, MemoryLoading } from "@/components/memory/memory-states";
import {
  draftFromForm,
  patchFromForm,
  type MemoryFormValues,
} from "@/components/memory/form";
import { filterMemories, relatedMemories } from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type { Shard } from "@/lib/memory/types";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

const LOADING_DELAY_MS = 200;

export const Memory = () => {
  const items = useMemoryStore((state) => state.items);
  const hydrated = useMemoryStore((state) => state.hydrated);
  const hydrationError = useMemoryStore((state) => state.hydrationError);

  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const memoryState = useUIStateStore((state) => state.memoryState);
  const setMemoryState = useUIStateStore((state) => state.setMemoryState);
  const setChatState = useUIStateStore((state) => state.setChatState);

  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [review, setReview] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Shard | null>(null);
  const [prefill, setPrefill] = useState("");
  const [forgetTarget, setForgetTarget] = useState<Shard | null>(null);
  const [showLoading, setShowLoading] = useState(false);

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

  const visible = useMemo(
    () => filterMemories(items, { query }).filter((item) => item.status === "active"),
    [items, query],
  );
  const pending = useMemo(
    () =>
      filterMemories(items, { filter: "pending", query }).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      ),
    [items, query],
  );
  const selected = useMemo(
    () =>
      selectedId
        ? (items.find((item) => item.id === selectedId) ?? null)
        : null,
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

  const openEdit = (item: Shard) => {
    setEditing(item);
    setPrefill("");
    setDialogOpen(true);
  };

  const select = (item: Shard) => {
    setSelectedId(item.id);
    setReview(item.status === "pending");
    setChatState({ railOpen: true, railPinned: false, railSection: "details" });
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

  const togglePin = (item: Shard) => {
    const result = useMemoryStore
      .getState()
      .update(item.id, { pinned: !item.pinned }, Date.now());
    if (!result.ok) toast.error(result.error);
  };

  const keep = (item: Shard) => {
    useMemoryStore.getState().promote(item.id, undefined, Date.now());
    toast("Memory kept");
  };

  const dismiss = (item: Shard) => {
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

  const openReview = () => {
    setReview(true);
    setQuery("");
  };

  const rail = {
    item: selected,
    related,
    onSelectRelated: select,
    onPin: () => selected && togglePin(selected),
    onEdit: () => selected && openEdit(selected),
    onForget: () => selected && setForgetTarget(selected),
  };

  return (
    <div className="relative flex min-w-0 flex-1 flex-row">
      <FeatureSidebar
        isOpen={memoryState.sidebarOpen}
        onOpenChange={(open) => setMemoryState({ sidebarOpen: open })}
      >
        <MemorySidebar
          query={query}
          onQueryChange={(value) => {
            setQuery(value);
            if (value) setReview(false);
          }}
          selectedId={selectedId}
          onSelect={select}
          onAdd={openAdd}
          onOpenSettings={() => setSettingsDialogOpen(true)}
          onClose={() => setMemoryState({ sidebarOpen: false })}
        />
      </FeatureSidebar>

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col pt-2 pb-2 pr-12",
          !memoryState.sidebarOpen && "pl-2",
        )}
      >
        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
          {hydrationError ? (
            <MemoryError
              message={hydrationError}
              onRetry={() => void useMemoryStore.persist.rehydrate()}
            />
          ) : !hydrated ? (
            showLoading ? <MemoryLoading /> : null
          ) : (
            <MemoryStream
              items={visible}
              pending={pending}
              selectedId={selectedId}
              review={review}
              onReview={openReview}
              onLeaveReview={() => setReview(false)}
              onSelect={select}
              onEdit={openEdit}
              onPin={togglePin}
              onForget={setForgetTarget}
              onKeep={keep}
              onDismiss={dismiss}
              onAdd={openAdd}
            />
          )}
        </div>
      </div>

      <RailShell
        label="Memory"
        targets={memoryRailTargets}
        peek={(section) => (
          <MemoryRailPeek section={section} {...rail} />
        )}
      >
        <MemoryRailStack {...rail} />
      </RailShell>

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

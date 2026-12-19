import { useState, type FC } from "react";
import { KIND_LABELS } from "@/components/memory/labels";
import { sourceLabel } from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type {
  Shard,
  ShardKind,
  ShardSource,
  ShardStatus,
} from "@/lib/memory/types";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { ToolCallBlock } from "@/lib/store/session/types";
import {
  shardSaveInputSchema,
  shardSaveOutputSchema,
} from "@/lib/ai/tools/memory";
import { ApprovalCard } from "@/components/chat/prompts/approval-card";
import { EmptyNote, ErrorNote } from "../../shared";
import { MemoryHint } from "./hint";

interface CaptureEntry {
  block: ToolCallBlock;
  statement: string;
  kind?: ShardKind;
  source?: ShardSource;
  status?: ShardStatus;
  itemId?: string;
  /** What the save did, so Undo reverses a creation or an in-place update. */
  outcome?: "created" | "updated" | "superseded";
  previous?: Shard;
  error?: string;
  saving: boolean;
}

const parseSave = (block: ToolCallBlock): CaptureEntry => {
  const input = shardSaveInputSchema.safeParse(block.input);
  const base = {
    block,
    statement:
      (input.success && input.data.statement) || "Memory",
    kind: input.success ? input.data.kind : undefined,
    saving: false,
  } as const;

  if (block.state === "executing") {
    return { ...base, saving: true };
  }

  const output = shardSaveOutputSchema.safeParse(block.output);
  if (output.success) {
    const data = output.data;
    if (!data.ok) {
      return {
        ...base,
        error: data.error ?? "This memory could not be saved.",
      };
    }
    if (data.item) {
      return {
        ...base,
        statement: data.item.statement,
        kind: data.item.kind,
        source: data.item.source,
        status: data.status ?? data.item.status,
        itemId: data.item.id,
        outcome: data.outcome,
        previous: data.previous,
      };
    }
    return { ...base, error: "This memory could not be saved." };
  }

  const raw =
    block.state === "error" &&
    typeof block.output === "string" &&
    block.output.trim()
      ? block.output
      : "This memory could not be saved.";
  return { ...base, error: raw };
};

const stateLabel = (entry: CaptureEntry, undone: boolean): string => {
  if (undone) return "Undone";
  if (entry.saving) return "Saving…";
  if (entry.error) return "Not saved";
  if (entry.status === "pending") return "Waiting for review";
  return "Saved";
};

const sourceOf = (source?: ShardSource): string =>
  source ? sourceLabel({ source }) : "This chat";

const CaptureRow: FC<{
  entry: CaptureEntry;
  undone: boolean;
  onUndo: () => void;
}> = ({ entry, undone, onUndo }) => (
  <div className="flex min-w-0 items-start gap-2 py-1.5 first:pt-0 last:pb-0">
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-xs text-foreground/85">{entry.statement}</span>
      <span className="flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground/65">
        {entry.kind ? <span>{KIND_LABELS[entry.kind]}</span> : null}
        {entry.kind ? <span aria-hidden>·</span> : null}
        <span>{sourceOf(entry.source)}</span>
        <span aria-hidden>·</span>
        <span>{stateLabel(entry, undone)}</span>
      </span>
      {entry.error ? <ErrorNote>{entry.error}</ErrorNote> : null}
      {entry.saving && !entry.error ? <EmptyNote>Saving…</EmptyNote> : null}
    </div>
    {entry.itemId && !undone && !entry.error && !entry.saving ? (
      <button
        type="button"
        onClick={onUndo}
        className="shrink-0 rounded-sm px-1.5 py-0.5 text-2xs font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Undo
      </button>
    ) : null}
  </div>
);

interface Props {
  blocks: ToolCallBlock[];
  /** Open the hint on first render; the flow leaves it collapsed. */
  defaultOpen?: boolean;
}

/**
 * Every `shard_save` in a message, as one whisper at the end of the reply.
 * The line folds open to the statements and Undo. Pending approvals and failed
 * saves open themselves so the reader is never left guessing.
 */
export const MemoryCaptureGroup: FC<Props> = ({ blocks, defaultOpen }) => {
  const forget = useMemoryStore((state) => state.forget);
  const restore = useMemoryStore((state) => state.restore);
  const approvals = useApprovalStore((state) => state.pending);
  const activeId = useSessionIndex((state) => state.activeId);
  const [undone, setUndone] = useState<Set<string>>(() => new Set());
  const [manual, setManual] = useState<boolean | null>(
    defaultOpen ? true : null,
  );

  if (blocks.length === 0) return null;

  const entries = blocks.map(parseSave);
  const live = entries.filter((entry) => !undone.has(entry.block.id));
  const saved = live.filter((entry) => !entry.error && !entry.saving);
  const pending = saved.filter((entry) => entry.status === "pending");
  const failures = live.filter((entry) => entry.error);
  const awaiting = live.some(
    (entry) => entry.block.approval?.status === "pending",
  );
  const open = manual ?? (awaiting || failures.length > 0);

  const label = (() => {
    if (live.length === 0) return "Undone";
    if (saved.length === 0 && failures.length === 0) return "Remembering…";
    if (pending.length > 0) return "Waiting for review";
    if (saved.length === 0) return "Couldn't remember";
    return "Remembered";
  })();

  const detail = (() => {
    if (live.length === 0) return "The memory was removed";
    if (saved.length === 0 && failures.length === 0) return "One moment…";
    if (pending.length > 0) {
      return pending.length === 1
        ? pending[0].statement
        : `${pending.length} memories need you`;
    }
    if (saved.length === 0) return "Nothing was stored";
    return saved.length === 1
      ? saved[0].statement
      : `${saved.length} things`;
  })();

  const undo = (entry: CaptureEntry) => {
    if (!entry.itemId && !entry.previous) return;
    // A dedupe or supersede save mutated an existing item; put the old wording
    // back by id before removing whatever new id the save created.
    if (entry.previous) restore([entry.previous]);
    if (entry.itemId && entry.itemId !== entry.previous?.id) {
      forget(entry.itemId);
    }
    setUndone((current) => new Set(current).add(entry.block.id));
  };

  return (
    <MemoryHint
      label={label}
      detail={detail}
      tone={failures.length > 0 && saved.length === 0 ? "error" : "default"}
      open={open}
      onToggle={() => setManual(!open)}
    >
      <div className="flex flex-col divide-y divide-border/40">
        {entries.map((entry) => {
          const request = approvals[entry.block.id];
          const approval = entry.block.approval;

          return (
            <div key={entry.block.id} className="min-w-0">
              <CaptureRow
                entry={entry}
                undone={undone.has(entry.block.id)}
                onUndo={() => undo(entry)}
              />
              {approval?.status === "pending" ? (
                <div className="pb-2">
                  <ApprovalCard
                    toolCallId={entry.block.id}
                    sessionId={request?.sessionId ?? activeId ?? ""}
                    approvalId={approval.id}
                    toolName={entry.block.toolName}
                    input={entry.block.input}
                    status={approval.status}
                    requestedAt={request?.requestedAt}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </MemoryHint>
  );
};

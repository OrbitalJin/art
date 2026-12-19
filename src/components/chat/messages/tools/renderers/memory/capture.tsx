import { useState, type FC } from "react";
import { NotebookPen } from "lucide-react";
import { KIND_LABELS } from "@/components/memory/labels";
import { useMemoryStore } from "@/lib/memory/store";
import type {
  MemoryItem,
  MemoryKind,
  MemorySource,
  MemoryStatus,
} from "@/lib/memory/types";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { ToolCallBlock } from "@/lib/store/session/types";
import {
  memorySaveInputSchema,
  memorySaveOutputSchema,
} from "@/lib/ai/tools/memory";
import { ApprovalCard } from "@/components/chat/prompts/approval-card";
import {
  CardBody,
  CardHeader,
  CardShell,
  EmptyNote,
  ErrorNote,
  ResultBadge,
  plural,
} from "../../shared";

interface CaptureEntry {
  block: ToolCallBlock;
  statement: string;
  kind?: MemoryKind;
  source?: MemorySource;
  status?: MemoryStatus;
  itemId?: string;
  /** What the save did, so Undo reverses a creation or an in-place update. */
  outcome?: "created" | "updated" | "superseded";
  previous?: MemoryItem;
  error?: string;
  saving: boolean;
}

const parseSave = (block: ToolCallBlock): CaptureEntry => {
  const input = memorySaveInputSchema.safeParse(block.input);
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

  const output = memorySaveOutputSchema.safeParse(block.output);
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
  if (entry.status === "pending") return "Pending review";
  return "Saved";
};

const sourceOf = (source?: MemorySource): string => {
  if (source?.journalId) return "Journal entry";
  if (source?.sessionId) return "Chat session";
  if (source?.manual) return "Added manually";
  return "This chat";
};

const CaptureRow: FC<{
  entry: CaptureEntry;
  undone: boolean;
  onUndo: () => void;
}> = ({ entry, undone, onUndo }) => (
  <div className="flex min-w-0 items-start gap-2 py-2 first:pt-0 last:pb-0">
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-xs text-foreground">{entry.statement}</span>
      <span className="flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground">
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
    {undone ? <ResultBadge>undone</ResultBadge> : null}
  </div>
);

interface Props {
  blocks: ToolCallBlock[];
  /** Open the row on first render; the flow leaves it collapsed. */
  defaultOpen?: boolean;
}

/**
 * Every `memory_save` in a message, as one row. The flow collects the calls
 * (consecutive or not) and renders this at the first save's position, so a turn
 * that remembers several things leaves one row instead of a stack.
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
  const open = manual ?? awaiting;

  const title = (() => {
    if (live.length === 0) return "Undone";
    if (saved.length === 0 && failures.length === 0) return "Remembering…";
    if (pending.length > 0) return "Pending review";
    if (saved.length === 0) return "Couldn't save";
    return `Remembered ${plural(saved.length, "thing")}`;
  })();

  const meta = (() => {
    const parts: string[] = [];
    if (pending.length > 0) parts.push(plural(saved.length, "thing"));
    if (failures.length > 0) parts.push(plural(failures.length, "failed"));
    if (live.some((entry) => entry.saving)) parts.push("saving");
    return parts.join(" · ");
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
    <CardShell>
      <CardHeader
        icon={
          <NotebookPen className="size-3.5 shrink-0 text-muted-foreground" />
        }
        title={title}
        meta={meta || undefined}
        open={open}
        onToggle={() => setManual(!open)}
      />
      {open ? (
        <CardBody>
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
        </CardBody>
      ) : null}
    </CardShell>
  );
};

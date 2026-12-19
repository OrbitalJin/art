import { useMemo, useState, type FC } from "react";
import { KIND_LABELS } from "@/components/memory/labels";
import type { ShardReceiptEntry } from "@/lib/memory/prompt";
import { sourceLabel } from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type { Shard } from "@/lib/memory/types";
import { MemoryHint } from "./hint";

interface Props {
  /** Non-core shard ids persisted on the assistant message. */
  refs: string[];
  /** The receipt snapshot captured at injection time, when present. */
  receipt?: ShardReceiptEntry[];
  /** The memory to resolve legacy ids against; defaults to the live store. */
  items?: Shard[];
  /** Open the receipt on first render; the transcript leaves it collapsed. */
  defaultOpen?: boolean;
}

const ReceiptLine: FC<{ entry: ShardReceiptEntry }> = ({ entry }) => (
  <div className="flex min-w-0 items-baseline gap-2 py-0.5">
    <span className="min-w-0 flex-1 truncate text-xs text-foreground/80">
      {entry.statement}
    </span>
    <span className="shrink-0 text-2xs text-muted-foreground/60">
      {KIND_LABELS[entry.kind]} · {sourceLabel(entry)}
    </span>
  </div>
);

/**
 * The quiet recall hint. “2 memories shaped this” is the whole headline; the
 * list behind the fold shows the exact memories that were in context. It is
 * derived from the snapshot persisted on the message, so reload, export, and
 * import show what was actually used — never a recomputation against the
 * current notebook. Legacy messages resolve their ids against the live store.
 */
export const ShardReceipt: FC<Props> = ({
  refs,
  receipt,
  items: provided,
  defaultOpen,
}) => {
  const stored = useMemoryStore((state) => state.items);
  const items = provided ?? stored;
  const [manual, setManual] = useState<boolean | null>(
    defaultOpen ? true : null,
  );
  const byId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );

  const entries = receipt && receipt.length > 0 ? receipt : null;
  const count = entries ? entries.length : refs.length;

  if (count === 0) return null;

  const open = manual ?? false;

  return (
    <MemoryHint
      label={
        count === 1 ? "1 memory shaped this" : `${count} memories shaped this`
      }
      open={open}
      onToggle={() => setManual(!open)}
    >
      <div className="mb-1 flex items-center gap-2 text-2xs text-muted-foreground/60">
        <span>Used in this reply</span>
      </div>
      <ul className="flex flex-col gap-0.5">
        {entries
          ? entries.map((entry) => (
              <li key={entry.id} className="min-w-0">
                <ReceiptLine entry={entry} />
              </li>
            ))
          : refs.map((id) => {
              const item = byId.get(id);
              return (
                <li key={id} className="min-w-0">
                  {item ? (
                    <div className="flex min-w-0 items-baseline gap-2 py-0.5">
                      <span className="min-w-0 flex-1 truncate text-xs text-foreground/80">
                        {item.statement}
                      </span>
                      <span className="shrink-0 text-2xs text-muted-foreground/60">
                        {KIND_LABELS[item.kind]} · {sourceLabel(item)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-2xs text-muted-foreground/60">
                      {id} · no longer in memory
                    </span>
                  )}
                </li>
              );
            })}
      </ul>
    </MemoryHint>
  );
};

import { useMemo, useState, type FC } from "react";
import { ChevronDown, NotebookPen } from "lucide-react";
import { KIND_LABELS } from "@/components/memory/labels";
import type { MemoryReceiptEntry } from "@/lib/memory/prompt";
import { sourceLabel } from "@/lib/memory/query";
import { useMemoryStore } from "@/lib/memory/store";
import type { MemoryItem } from "@/lib/memory/types";
import { formatCount, MetaLine } from "../../shared";
import { MemoryItemLine } from "./parts";

interface Props {
  /** Non-core memory ids persisted on the assistant message. */
  refs: string[];
  /** The receipt snapshot captured at injection time, when present. */
  receipt?: MemoryReceiptEntry[];
  /** The notebook to resolve legacy ids against; defaults to the live store. */
  items?: MemoryItem[];
  /** Open the receipt on first render; the transcript leaves it collapsed. */
  defaultOpen?: boolean;
}

const ReceiptLine: FC<{ entry: MemoryReceiptEntry }> = ({ entry }) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <span className="text-xs text-foreground">{entry.statement}</span>
    <MetaLine
      items={[KIND_LABELS[entry.kind], sourceLabel(entry)]}
    />
  </div>
);

/**
 * The quiet recall receipt. It is derived from the snapshot persisted on the
 * message, so reload, export, and import show what was actually in context —
 * never a recomputation against the current notebook. Legacy messages resolve
 * their ids against the live store. Core-only turns persist no ids and
 * therefore render nothing.
 */
export const MemoryReceipt: FC<Props> = ({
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
    <div className="mt-2 flex min-w-0 flex-col gap-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setManual(!open)}
        className="flex w-fit items-center gap-1.5 rounded-sm text-xs text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <NotebookPen aria-hidden className="size-3 shrink-0" />
        <span>{formatCount(count, "memory", "memories")} in context</span>
        <ChevronDown
          aria-hidden
          className={`size-3 shrink-0 transition-transform ${
            open ? "" : "-rotate-90"
          }`}
        />
      </button>

      {open ? (
        <ul className="flex flex-col gap-1.5 border-l border-border/50 pl-2.5">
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
                      <MemoryItemLine item={item} />
                    ) : (
                      <span className="text-2xs text-muted-foreground">
                        {id} · no longer in memory
                      </span>
                    )}
                  </li>
                );
              })}
        </ul>
      ) : null}
    </div>
  );
};

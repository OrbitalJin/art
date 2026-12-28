import { useState, type FC } from "react";
import { KIND_LABELS } from "@/components/memory/labels";
import type { RecalledShard } from "@/lib/ai/chat/message-adapter";
import { sourceLabel } from "@/lib/memory/query";
import { MemoryHint } from "./hint";

interface Props {
  /** Shards returned by completed recall tool calls in this message. */
  entries: RecalledShard[];
  /** Open the hint on first render; the transcript leaves it collapsed. */
  defaultOpen?: boolean;
}

const RecallLine: FC<{ entry: RecalledShard }> = ({ entry }) => (
  <div className="flex min-w-0 items-baseline gap-3 py-[0.16em]">
    <span className="min-w-0 flex-1 text-[0.8125rem] leading-[1.65] tracking-[-0.006em] text-content-secondary">
      {entry.statement}
    </span>
    <span className="shrink-0 whitespace-nowrap font-mono text-[0.85em] text-content-tertiary">
      {KIND_LABELS[entry.kind]} · {sourceLabel(entry)}
    </span>
  </div>
);

/**
 * The quiet recall hint. It is derived from the completed memory tool calls
 * already in the message, so the list behind the fold is exactly what the
 * lookup returned — never a metadata receipt or a recomputation against the
 * current notebook.
 */
export const RecallHint: FC<Props> = ({ entries, defaultOpen }) => {
  const [manual, setManual] = useState<boolean | null>(
    defaultOpen ? true : null,
  );

  if (entries.length === 0) return null;

  const open = manual ?? false;
  const count = entries.length;

  return (
    <MemoryHint
      label={count === 1 ? "Recalled 1 memory" : `Recalled ${count} memories`}
      open={open}
      onToggle={() => setManual(!open)}
    >
      <ul className="flex min-w-0 flex-col">
        {entries.map((entry) => (
          <li key={entry.id} className="min-w-0">
            <RecallLine entry={entry} />
          </li>
        ))}
      </ul>
    </MemoryHint>
  );
};

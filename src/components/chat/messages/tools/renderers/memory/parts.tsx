import type { FC } from "react";
import { KIND_LABELS, STATUS_LABELS } from "@/components/memory/labels";
import { sourceLabel } from "@/lib/memory/query";
import type { MemoryItem } from "@/lib/memory/types";
import { MetaLine } from "../../shared";

/** One line of a memory result: the statement, then kind, status, and source. */
export const MemoryItemLine: FC<{ item: MemoryItem }> = ({ item }) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <span className="text-xs text-foreground">{item.statement}</span>
    <MetaLine
      items={[KIND_LABELS[item.kind], STATUS_LABELS[item.status], sourceLabel(item)]}
    />
  </div>
);

/** The expanded body of a single memory: statement, fields, and detail. */
export const MemoryItemDetail: FC<{ item: MemoryItem }> = ({ item }) => (
  <div className="flex flex-col gap-2">
    <span className="text-xs text-foreground">{item.statement}</span>
    <MetaLine
      items={[KIND_LABELS[item.kind], STATUS_LABELS[item.status], sourceLabel(item)]}
    />
    {item.detail ? (
      <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
        {item.detail}
      </p>
    ) : null}
  </div>
);

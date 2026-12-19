import { Button } from "@/components/ui/button";
import { sourceLabel } from "@/lib/memory/query";
import type { MemoryItem } from "@/lib/memory/types";
import { KIND_LABELS } from "./labels";

interface MemoryReviewQueueProps {
  items: MemoryItem[];
  onKeep: (item: MemoryItem) => void;
  onEdit: (item: MemoryItem) => void;
  onDismiss: (item: MemoryItem) => void;
}

/**
 * Pending captures wait here. Nothing in this queue is retrievable until the
 * user keeps it.
 */
export const MemoryReviewQueue = ({
  items,
  onKeep,
  onEdit,
  onDismiss,
}: MemoryReviewQueueProps) => {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="memory-review-heading"
      className="rounded-xl border border-border/50 bg-card"
    >
      <div className="border-b border-border/50 px-3 py-2.5">
        <h2 id="memory-review-heading" className="text-sm font-medium">
          Pending review
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
            {items.length}
          </span>
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Keep what is right, edit the wording, or dismiss it. Pending memories
          are never used until you keep them.
        </p>
      </div>

      <ul className="divide-y divide-border/50">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>{KIND_LABELS[item.kind]}</span>
                <span aria-hidden>·</span>
                <span>{sourceLabel(item)}</span>
              </div>
              <p className="mt-0.5 text-sm">{item.statement}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => onKeep(item)}
              >
                Keep
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => onEdit(item)}
              >
                Edit
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => onDismiss(item)}
              >
                No
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

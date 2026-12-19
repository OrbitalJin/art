import { useMemo, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateAsAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { KIND_LABELS } from "@/components/memory/labels";
import { sourceLabel } from "@/lib/memory/query";
import type { Shard } from "@/lib/memory/types";

interface Props {
  items: Shard[];
  pending: Shard[];
  selectedId: string | null;
  review: boolean;
  onReview: () => void;
  onLeaveReview: () => void;
  onSelect: (item: Shard) => void;
  onEdit: (item: Shard) => void;
  onPin: (item: Shard) => void;
  onForget: (item: Shard) => void;
  onKeep: (item: Shard) => void;
  onDismiss: (item: Shard) => void;
  onAdd: () => void;
}

const MetaLine: React.FC<{ item: Shard }> = ({ item }) => (
  <span className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground/60">
    <span className="text-muted-foreground/80">{KIND_LABELS[item.kind]}</span>
    {item.subject ? (
      <>
        <span aria-hidden>·</span>
        <span>{item.subject}</span>
      </>
    ) : null}
    <span aria-hidden>·</span>
    <span>{sourceLabel(item)}</span>
    {item.useCount > 0 ? (
      <>
        <span aria-hidden>·</span>
        <span>used {item.useCount}×</span>
      </>
    ) : null}
  </span>
);

const MemoryRow: React.FC<{
  item: Shard;
  selected: boolean;
  onSelect: (item: Shard) => void;
  onEdit: (item: Shard) => void;
  onPin: (item: Shard) => void;
  onForget: (item: Shard) => void;
}> = ({ item, selected, onSelect, onEdit, onPin, onForget }) => (
  <li className="group/memory relative">
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex w-full min-w-0 flex-col rounded-2xl border px-3 py-2.5 text-left outline-none",
        "transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
        selected
          ? "border-foreground/20 bg-accent/40"
          : "border-border/60 bg-card hover:border-border",
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-sm leading-snug text-foreground/95">
          {item.statement}
        </span>
        {item.pinned ? (
          <span className="shrink-0 text-2xs text-amber-600/80 dark:text-amber-400/80">
            Pinned
          </span>
        ) : null}
      </span>
      {item.detail ? (
        <span className="mt-0.5 line-clamp-1 text-xs leading-relaxed text-muted-foreground/70">
          {item.detail}
        </span>
      ) : null}
      <span className="mt-1 flex min-w-0 items-center gap-2">
        <MetaLine item={item} />
        <span className="ml-auto shrink-0 text-2xs text-muted-foreground/45">
          {formatDateAsAgo(item.updatedAt)}
        </span>
      </span>
    </button>

    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={`Actions for ${item.statement}`}
            className={cn(
              "absolute top-1.5 right-1.5 text-muted-foreground",
              "opacity-0 transition-opacity group-focus-within/memory:opacity-100",
              "group-hover/memory:opacity-100 focus-visible:opacity-100",
            )}
          />
        }
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onEdit(item)}>Edit</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPin(item)}>
          {item.pinned ? "Unpin" : "Pin"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onForget(item)}>
          Forget
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </li>
);

const Group: React.FC<{ label: string; count: number; children: ReactNode }> = ({
  label,
  count,
  children,
}) => (
  <section className="mt-3 first:mt-0">
    <div className="flex h-6 items-center gap-2 px-0.5">
      <span className="text-2xs font-medium text-muted-foreground/70">
        {label}
      </span>
      <span aria-hidden className="h-px min-w-3 flex-1 bg-border/50" />
      <span className="font-mono text-3xs text-muted-foreground/45">
        {count}
      </span>
    </div>
    <ul className="m-0 mt-1 flex list-none flex-col gap-1.5 p-0">{children}</ul>
  </section>
);

const ReviewCard: React.FC<{
  item: Shard;
  onEdit: (item: Shard) => void;
  onKeep: (item: Shard) => void;
  onDismiss: (item: Shard) => void;
}> = ({ item, onEdit, onKeep, onDismiss }) => {
  const quote = item.evidence?.find((entry) => entry.quote)?.quote;

  return (
    <article className="overflow-hidden rounded-xl border border-border/60 bg-card">
      <div className="flex items-start gap-2 px-3 pt-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug text-foreground/95">
            {item.statement}
          </p>
          <div className="mt-1">
            <MetaLine item={item} />
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-amber-500/25 bg-amber-500/[0.07] px-1.5 py-0.5 text-2xs text-amber-700 dark:text-amber-300">
          {item.status === "pending" ? "Waiting" : "Review"}
        </span>
      </div>

      {quote ? (
        <div className="mx-3 mt-2 border-l-2 border-border/60 bg-foreground/[0.03] px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground/75">
          <span className="mr-1.5 font-mono text-3xs text-muted-foreground/50">
            You
          </span>
          “{quote}”
        </div>
      ) : null}

      <div className="mt-2 flex items-center gap-1 border-t border-border/50 bg-foreground/[0.02] px-2 py-1.5">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="text-muted-foreground/70 hover:text-foreground"
          onClick={() => onDismiss(item)}
        >
          Dismiss
        </Button>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="text-muted-foreground/70 hover:text-foreground"
          onClick={() => onEdit(item)}
        >
          Edit
        </Button>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="ml-auto text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200"
          onClick={() => onKeep(item)}
        >
          Keep
        </Button>
      </div>
    </article>
  );
};

/**
 * The notebook's right page: a flat stream of cards with the only review
 * interruption being one quiet amber line. Selecting a row opens the rail.
 */
export const MemoryStream: React.FC<Props> = ({
  items,
  pending,
  selectedId,
  review,
  onReview,
  onLeaveReview,
  onSelect,
  onEdit,
  onPin,
  onForget,
  onKeep,
  onDismiss,
  onAdd,
}) => {
  const groups = useMemo(
    () => ({
      pinned: items.filter((item) => item.pinned),
      recent: items.filter((item) => !item.pinned),
    }),
    [items],
  );

  if (review) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex items-end gap-2 pb-1">
          <button
            type="button"
            onClick={onLeaveReview}
            className="text-xs text-muted-foreground/70 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            ← All memories
          </button>
          <span className="ml-auto font-mono text-3xs text-muted-foreground/45">
            {pending.length} pending
          </span>
        </header>
        <h2 className="pb-1 text-sm font-medium">Review</h2>
        <p className="pb-3 text-xs leading-relaxed text-muted-foreground/70">
          Art wrote these down but has not used them. Keep the wording, edit it,
          or dismiss it for good.
        </p>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-2">
          {pending.length === 0 ? (
            <p className="pt-1 text-xs text-muted-foreground/70">
              Nothing is waiting. New captures land here when they need you.
            </p>
          ) : (
            pending.map((item) => (
              <ReviewCard
                key={item.id}
                item={item}
                onEdit={onEdit}
                onKeep={onKeep}
                onDismiss={onDismiss}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2">
        <h2 className="text-sm font-medium">All memories</h2>
        <span className="font-mono text-3xs text-muted-foreground/50">
          {items.length}
        </span>
        <span className="ml-auto text-2xs text-muted-foreground/55">
          Recently updated
        </span>
      </header>

      {pending.length > 0 ? (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1.5">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-foreground/85">
              {pending.length} {pending.length === 1 ? "memory is" : "memories are"} waiting
            </p>
            <p className="truncate text-2xs text-muted-foreground/65">
              Art held these back because they are sensitive.
            </p>
          </div>
          <button
            type="button"
            onClick={onReview}
            className="shrink-0 rounded-md border border-amber-500/25 px-1.5 py-0.5 text-2xs text-foreground/80 outline-none transition-colors hover:bg-amber-500/10 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Review
          </button>
        </div>
      ) : null}

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto scroll-fade-y pb-3">
        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-1.5 pt-8">
            <p className="text-sm text-muted-foreground">Nothing remembered yet.</p>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground/65">
              Memories appear when you tell Art something worth keeping.
            </p>
            <button
              type="button"
              onClick={onAdd}
              className="mt-1 text-xs font-medium text-foreground/80 underline underline-offset-4 decoration-border outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              Add the first memory
            </button>
          </div>
        ) : (
          <>
            {groups.pinned.length > 0 ? (
              <Group label="Pinned" count={groups.pinned.length}>
                {groups.pinned.map((item) => (
                  <MemoryRow
                    key={item.id}
                    item={item}
                    selected={item.id === selectedId}
                    onSelect={onSelect}
                    onEdit={onEdit}
                    onPin={onPin}
                    onForget={onForget}
                  />
                ))}
              </Group>
            ) : null}
            {groups.recent.length > 0 ? (
              <Group label="Recent" count={groups.recent.length}>
                {groups.recent.map((item) => (
                  <MemoryRow
                    key={item.id}
                    item={item}
                    selected={item.id === selectedId}
                    onSelect={onSelect}
                    onEdit={onEdit}
                    onPin={onPin}
                    onForget={onForget}
                  />
                ))}
              </Group>
            ) : null}
          </>
        )}
      </div>

      <div className="shrink-0 pt-1">
        <button
          type="button"
          onClick={onAdd}
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-xl border border-border/70 bg-card px-3",
            "text-left text-xs text-muted-foreground/65 outline-none",
            "transition-colors hover:border-border hover:text-foreground/70",
            "focus-visible:ring-2 focus-visible:ring-ring/50",
          )}
        >
          <span className="min-w-0 flex-1 truncate">
            Add something worth remembering…
          </span>
          <span className="shrink-0 rounded-md bg-primary px-2 py-1 text-2xs font-medium text-primary-foreground">
            Add
          </span>
        </button>
      </div>
    </div>
  );
};

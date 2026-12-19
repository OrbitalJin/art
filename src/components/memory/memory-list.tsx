import { MoreHorizontal, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateAsAgo } from "@/lib/utils";
import { sourceLabel } from "@/lib/memory/query";
import type { MemoryItem } from "@/lib/memory/types";
import { KIND_LABELS } from "./labels";

interface MemoryListProps {
  items: MemoryItem[];
  selectedId: string | null;
  onSelect: (item: MemoryItem) => void;
  onEdit: (item: MemoryItem) => void;
  onPin: (item: MemoryItem) => void;
  onForget: (item: MemoryItem) => void;
}

const usageLabel = (item: MemoryItem): string => {
  if (item.useCount === 0 || item.lastUsedAt === undefined) return "Never used";
  return `Used ${item.useCount}× · ${formatDateAsAgo(item.lastUsedAt)}`;
};

export const MemoryList = ({
  items,
  selectedId,
  onSelect,
  onEdit,
  onPin,
  onForget,
}: MemoryListProps) => (
  <ul className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/50 bg-card">
    {items.map((item) => {
      const selected = item.id === selectedId;
      return (
        <li
          key={item.id}
          className={
            selected ? "flex items-start gap-2 bg-accent" : "flex items-start gap-2"
          }
        >
          <button
            type="button"
            onClick={() => onSelect(item)}
            aria-current={selected ? "true" : undefined}
            className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-3 py-2.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="mt-0.5 min-w-9">
              <Badge className="bg-muted text-muted-foreground">
                {KIND_LABELS[item.kind]}
              </Badge>
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <span
                  className={
                    item.status === "pending"
                      ? "text-sm text-muted-foreground"
                      : "text-sm"
                  }
                >
                  {item.statement}
                </span>
                {item.pinned ? (
                  <Pin aria-label="Pinned" className="size-3 text-primary" />
                ) : null}
                {item.status === "pending" ? (
                  <Badge>Pending</Badge>
                ) : null}
              </span>
              {item.detail ? (
                <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                  {item.detail}
                </span>
              ) : null}
              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>{sourceLabel(item)}</span>
                <span aria-hidden>·</span>
                <span>{usageLabel(item)}</span>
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
                  className="mt-2 mr-1 shrink-0 text-muted-foreground"
                />
              }
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(item)}>
                <Pencil />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onPin(item)}>
                {item.pinned ? <PinOff /> : <Pin />}
                {item.pinned ? "Unpin" : "Pin"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => onForget(item)}>
                <Trash2 />
                Forget
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      );
    })}
  </ul>
);

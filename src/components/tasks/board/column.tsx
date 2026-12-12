import React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  ArrowDownUp,
  ArrowUpDown,
  Calendar,
  Lock,
  TriangleAlert,
  Type,
  X,
  Zap,
} from "lucide-react";
import type { Task } from "@/lib/store/tasks/types";
import { useTaskSorting } from "@/hooks/use-task-sorting";
import { cn } from "@/lib/utils";
import { BoardItem } from "./item";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

interface Props {
  id: string;
  title: string;
  items: Task[];
  overId: string | null;
  onDelete: (id: string) => void;
  onEdit?: (task: Task) => void;
  className?: string;
}

const SORT_LABELS = {
  title: { label: "Title", icon: Type },
  urgency: { label: "Urgency", icon: TriangleAlert },
  due: { label: "Due date", icon: Calendar },
  energy: { label: "Energy", icon: Zap },
};

const LANE_TONE: Record<string, string> = {
  backlog: "bg-muted-foreground/25",
  inProgress: "bg-emerald-500",
  completed: "bg-muted-foreground/25",
};

const OrderingLockedHint = () => (
  <HoverCard>
    <HoverCardTrigger
      delay={200}
      closeDelay={150}
      render={<Lock size={11} className="shrink-0 text-muted-foreground/50" />}
    />
    <HoverCardContent
      align="start"
      side="bottom"
      className="w-56 rounded-xl border border-border p-3 shadow-xl"
    >
      <p className="mb-1 flex items-center gap-2 text-[11.5px] font-medium">
        <Lock className="size-3 text-primary" />
        Ordering locked
      </p>
      <p className="text-[10.5px] leading-relaxed text-muted-foreground">
        Reordering is off while a sort is active. Clear it to move tasks by hand.
      </p>
    </HoverCardContent>
  </HoverCard>
);

/** One status lane: an open column on the canvas, not a card. */
export const BoardColumn: React.FC<Props> = ({
  id,
  title,
  items,
  overId,
  onDelete,
  onEdit,
  className,
}) => {
  const { setNodeRef, isOver } = useDroppable({ id });

  const { sortedItems, sortConfig, setSortConfig, handleSort, isManualOrder } =
    useTaskSorting(items);

  const isOverColumn =
    isOver || (overId !== null && items.some((item) => item.id === overId));

  const activeSortField = sortConfig?.field;
  const activeSort = activeSortField ? SORT_LABELS[activeSortField] : null;
  const ActiveSortIcon = activeSort?.icon;

  const sortDirectionIcon =
    sortConfig?.direction === "asc" ? (
      <ArrowUpDown className="size-3" />
    ) : (
      <ArrowDownUp className="size-3" />
    );

  const sortControls = sortConfig ? (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        onClick={() => handleSort(sortConfig.field)}
        className="flex h-6 items-center gap-1 rounded-[5px] px-1.5 text-[10px] text-foreground/70 outline-none transition-colors hover:bg-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {ActiveSortIcon ? <ActiveSortIcon className="size-3" /> : null}
        {activeSort?.label}
        {sortDirectionIcon}
      </button>
      <button
        type="button"
        aria-label="Clear sort"
        onClick={() => setSortConfig(null)}
        className="flex size-6 items-center justify-center rounded-[5px] text-muted-foreground/50 outline-none transition-colors hover:bg-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <X className="size-3" />
      </button>
    </div>
  ) : (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={sortedItems.length === 0}
        render={
          <button
            type="button"
            className="flex h-6 items-center gap-1 rounded-[5px] px-1.5 text-[10px] text-muted-foreground/50 outline-none transition-colors hover:bg-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        <ArrowUpDown className="size-3" />
        Sort
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="rounded-xl">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sort by</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => handleSort("title")}>
            <Type />
            Title
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleSort("urgency")}>
            <TriangleAlert />
            Urgency
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleSort("due")}>
            <Calendar />
            Due date
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleSort("energy")}>
            <Zap />
            Energy
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-1 flex-col px-3",
        "lg:border-l lg:border-border/50 lg:first:border-l-0",
        isOverColumn && "bg-accent/10",
        className,
      )}
    >
      <div className="flex h-[30px] shrink-0 items-center gap-2">
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            LANE_TONE[id] ?? "bg-muted-foreground/25",
          )}
        />
        <p className="truncate text-[11.5px] font-medium text-foreground/70">
          {title}
        </p>
        <span className="font-mono text-[9.5px] text-muted-foreground/50">
          {items.length}
        </span>
        {!isManualOrder && <OrderingLockedHint />}
        {sortControls}
      </div>

      <SortableContext
        items={sortedItems.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="min-h-0 flex-1 overflow-y-auto scroll-fade-y pt-1.5 pb-2">
          {sortedItems.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {sortedItems.map((item) => (
                <BoardItem
                  key={item.id}
                  item={item}
                  onDelete={onDelete}
                  onEdit={onEdit}
                  disabled={!isManualOrder}
                />
              ))}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center">
              <p className="text-[11px] text-muted-foreground/50">No tasks</p>
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
};

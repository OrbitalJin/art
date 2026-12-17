import React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Lock,
  Plus,
  TriangleAlert,
  Type,
  X,
  Zap,
} from "lucide-react";
import type { Task } from "@/lib/store/tasks/types";
import { useTaskSorting } from "@/hooks/use-task-sorting";
import { cn } from "@/lib/utils";
import { shortcutAria, shortcutLabel } from "@/lib/shortcuts";
import { BoardItem, BoardItemGhost } from "./item";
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
  /** Drop placeholder rendered in this lane while a card is dragged in. */
  ghost?: { item: Task; beforeId: string | null } | null;
  /** Card hidden from its source lane once its ghost is shown elsewhere. */
  hideId?: string | null;
  onDelete: (id: string) => void;
  onEdit?: (task: Task) => void;
  onCreate?: () => void;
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

const newTaskAria = shortcutAria("newItem");
const newTaskHint = shortcutLabel("newItem");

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
      <p className="mb-1 flex items-center gap-2 text-xs font-medium">
        <Lock className="size-3 text-primary" />
        Ordering locked
      </p>
      <p className="text-2xs leading-relaxed text-muted-foreground">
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
  ghost,
  hideId,
  onDelete,
  onEdit,
  onCreate,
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
      <ChevronUp className="size-3" />
    ) : (
      <ChevronDown className="size-3" />
    );

  const sortControls = sortConfig ? (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        onClick={() => handleSort(sortConfig.field)}
        className="flex h-6 items-center gap-1 rounded-[5px] px-1.5 text-2xs text-foreground/70 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {ActiveSortIcon ? <ActiveSortIcon className="size-3" /> : null}
        {activeSort?.label}
        {sortDirectionIcon}
      </button>
      <button
        type="button"
        aria-label="Clear sort"
        onClick={() => setSortConfig(null)}
        className="flex size-6 items-center justify-center rounded-[5px] text-muted-foreground/50 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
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
            className="flex h-6 items-center gap-1 rounded-[5px] px-1.5 text-2xs text-muted-foreground/50 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        <ChevronsUpDown className="size-3" />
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

  const visibleItems = hideId
    ? sortedItems.filter((item) => item.id !== hideId)
    : sortedItems;

  const ghostBeforeIndex = ghost?.beforeId
    ? visibleItems.findIndex((item) => item.id === ghost.beforeId)
    : -1;

  const renderItems = () => {
    const nodes: React.ReactNode[] = [];

    visibleItems.forEach((item, index) => {
      if (ghost && index === ghostBeforeIndex) {
        nodes.push(<BoardItemGhost key="drop-ghost" item={ghost.item} />);
      }
      nodes.push(
        <BoardItem
          key={item.id}
          item={item}
          onDelete={onDelete}
          onEdit={onEdit}
          disabled={!isManualOrder}
        />,
      );
    });

    if (ghost && ghostBeforeIndex === -1) {
      nodes.push(<BoardItemGhost key="drop-ghost" item={ghost.item} />);
    }

    return nodes;
  };

  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
        "rounded-xl border border-border/70 bg-background/90",
        isOverColumn && "inset-ring-1 inset-ring-ring/40",
        className,
      )}
    >
      <div className="flex h-9 shrink-0 items-center gap-2 px-2.5">
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            LANE_TONE[id] ?? "bg-muted-foreground/25",
          )}
        />
        <p className="truncate text-xs font-medium text-foreground/70">
          {title}
        </p>
        <span className="font-mono text-3xs text-muted-foreground/50">
          {items.length}
        </span>
        <span aria-hidden className="flex-1" />
        {!isManualOrder && <OrderingLockedHint />}
        {sortControls}
        {onCreate ? (
          <button
            type="button"
            aria-label="New task"
            aria-keyshortcuts={newTaskAria}
            title={newTaskHint}
            onClick={onCreate}
            className="flex size-6 shrink-0 items-center justify-center rounded-[5px] text-muted-foreground/50 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <Plus className="size-3.5" strokeWidth={1.75} />
          </button>
        ) : null}
      </div>

      <SortableContext
        items={visibleItems.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="min-h-0 flex-1 overflow-y-auto scroll-fade-y px-2 pt-1.5 pb-2">
          {visibleItems.length > 0 || ghost ? (
            <div className="flex flex-col gap-1.5">{renderItems()}</div>
          ) : (
            <div className="flex h-full items-center justify-center">
              {onCreate ? (
                <button
                  type="button"
                  aria-label="Add task"
                  aria-keyshortcuts={newTaskAria}
                  title={newTaskHint}
                  onClick={onCreate}
                  className="flex h-7 items-center gap-1.5 rounded-lg border border-dashed border-border px-2.5 text-2xs text-muted-foreground/60 outline-none transition-colors hover:border-transparent hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <Plus className="size-3" strokeWidth={2} />
                  Add task
                </button>
              ) : (
                <p className="text-2xs text-muted-foreground/50">No tasks</p>
              )}
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
};

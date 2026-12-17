import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  closestCenter,
} from "@dnd-kit/core";
import { snapCenterToCursor } from "@dnd-kit/modifiers";
import { arrayMove } from "@dnd-kit/sortable";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import {
  COLUMN_LABELS,
  COLUMNS,
  type ColumnId,
  type Task,
  type TaskStatus,
} from "@/lib/store/tasks/types";
import { getUnmetDependencies } from "@/lib/tasks/dependency-utils";
import { toast } from "sonner";
import { BoardColumn } from "@/components/tasks/board/column";
import { BoardItem } from "@/components/tasks/board/item";
import { cn } from "@/lib/utils";
import { ArrowRightLeft } from "lucide-react";

interface TaskBoardProps {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onCreate: () => void;
}

const MobileDropZone = ({
  colId,
  label,
}: {
  colId: ColumnId;
  label: string;
}) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `zone-${colId}`,
  });

  const zoneStyle = isOver
    ? "bg-primary text-primary-foreground"
    : "bg-muted/50 text-muted-foreground";

  const iconStyle = isOver ? "animate-pulse" : "opacity-50";

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 transition-colors duration-200",
        zoneStyle,
      )}
    >
      <ArrowRightLeft className={cn("size-4", iconStyle)} />
      <span className="text-center text-2xs font-medium uppercase tracking-wider">
        {label}
      </span>
    </div>
  );
};

export const TaskBoard = ({ tasks, onEdit, onCreate }: TaskBoardProps) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<{
    colId: ColumnId;
    beforeId: string | null;
  } | null>(null);
  const [isLargeScreen, setIsLargeScreen] = useState(false);
  const [activeLane, setActiveLane] = useState<ColumnId>(COLUMNS[0]);
  const laneRefs = useRef<Partial<Record<ColumnId, HTMLDivElement | null>>>({});

  const moveTaskToPosition = useTasksStore((state) => state.moveTaskToPosition);
  const reorderColumnTasks = useTasksStore((state) => state.reorderColumnTasks);
  const deleteTask = useTasksStore((state) => state.deleteTask);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 120,
        tolerance: 8,
      },
    }),
  );

  useEffect(() => {
    const checkSize = () => setIsLargeScreen(window.innerWidth >= 1024);
    checkSize();
    window.addEventListener("resize", checkSize);
    return () => window.removeEventListener("resize", checkSize);
  }, []);

  const tasksByColumn = useMemo(() => {
    const sortByPos = (items: Task[]) =>
      [...items].sort((a, b) => a.position - b.position);

    return Object.fromEntries(
      COLUMNS.map((colId) => [
        colId,
        sortByPos(tasks.filter((task) => task.status === colId)),
      ]),
    ) as Record<ColumnId, Task[]>;
  }, [tasks]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    setDragOver(null);
  };

  /** Where a hovered droppable would put the active card. */
  const resolveDropTarget = (overId: string) => {
    if (overId.startsWith("zone-")) {
      return {
        colId: overId.replace("zone-", "") as ColumnId,
        beforeId: null,
      };
    }

    if (COLUMNS.includes(overId as ColumnId)) {
      return { colId: overId as ColumnId, beforeId: null };
    }

    const overTask = tasks.find((task) => task.id === overId);
    if (!overTask) return null;

    return { colId: overTask.status, beforeId: overTask.id };
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    const activeTask = tasks.find((task) => task.id === active.id);

    if (!over || !activeTask) {
      setDragOver(null);
      return;
    }

    const target = resolveDropTarget(over.id as string);
    if (!target || target.colId === activeTask.status) {
      setDragOver(null);
      return;
    }

    setDragOver((current) =>
      current &&
      current.colId === target.colId &&
      current.beforeId === target.beforeId
        ? current
        : target,
    );
  };

  const resetDrag = () => {
    setActiveId(null);
    setDragOver(null);
  };

  /** Bring a lane into view on the narrow layout; a no-op in the grid. */
  const revealLane = (id: ColumnId) => {
    laneRefs.current[id]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  };

  /** The lane nearest the track's centre, for the swipe indicator. */
  const trackScroll = (track: HTMLDivElement) => {
    const trackRect = track.getBoundingClientRect();
    const middle = trackRect.left + trackRect.width / 2;
    let nearest: ColumnId = COLUMNS[0];
    let closest = Number.POSITIVE_INFINITY;

    for (const id of COLUMNS) {
      const lane = laneRefs.current[id];
      if (!lane) continue;
      const rect = lane.getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - middle);
      if (distance < closest) {
        closest = distance;
        nearest = id;
      }
    }

    setActiveLane(nearest);
  };

  /** Completing a task is refused while its dependencies are open. */
  const canComplete = (task: Task) => {
    const unmet = getUnmetDependencies(task, tasks);
    if (unmet.length === 0) return true;
    toast.error("Cannot complete task", {
      description: `Unmet dependencies: ${unmet.map((d) => d.title).join(", ")}`,
    });
    return false;
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    resetDrag();

    if (!over) return;

    const activeTask = tasks.find((task) => task.id === active.id);
    if (!activeTask) return;

    const overTargetId = over.id as string;

    if (overTargetId.startsWith("zone-")) {
      const destStatus = overTargetId.replace("zone-", "") as TaskStatus;

      if (activeTask.status !== destStatus) {
        if (destStatus === "completed" && !canComplete(activeTask)) return;
        moveTaskToPosition(
          activeTask.id,
          destStatus,
          tasksByColumn[destStatus].length,
        );
        revealLane(destStatus as ColumnId);
      }

      return;
    }

    const overIsColumn = COLUMNS.includes(overTargetId as ColumnId);

    if (overIsColumn) {
      const destStatus = overTargetId as TaskStatus;

      if (activeTask.status === destStatus) {
        const ids = tasksByColumn[destStatus].map((t) => t.id);
        reorderColumnTasks(
          destStatus,
          arrayMove(ids, ids.indexOf(activeTask.id), ids.length - 1),
        );
      } else {
        if (destStatus === "completed" && !canComplete(activeTask)) return;
        moveTaskToPosition(
          activeTask.id,
          destStatus,
          tasksByColumn[destStatus].length,
        );
      }

      return;
    }

    const overTask = tasks.find((task) => task.id === overTargetId);
    if (!overTask) return;

    const sourceStatus = activeTask.status;
    const destStatus = overTask.status;

    if (sourceStatus === destStatus) {
      const items = tasksByColumn[sourceStatus];
      const oldIdx = items.findIndex((t) => t.id === activeTask.id);
      const newIdx = items.findIndex((t) => t.id === overTask.id);

      reorderColumnTasks(
        sourceStatus,
        arrayMove(
          items.map((t) => t.id),
          oldIdx,
          newIdx,
        ),
      );
    } else {
      if (destStatus === "completed" && !canComplete(activeTask)) return;
      const destIndex = tasksByColumn[destStatus].findIndex(
        (t) => t.id === overTask.id,
      );
      moveTaskToPosition(
        activeTask.id,
        destStatus,
        destIndex === -1 ? tasksByColumn[destStatus].length : destIndex,
      );
    }
  };

  const activeItem = tasks.find((task) => task.id === activeId);
  const crossColumnDrag = Boolean(
    dragOver && activeItem && activeItem.status !== dragOver.colId,
  );
  const showMobileDropZones = !isLargeScreen && activeId;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[snapCenterToCursor]}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={resetDrag}
    >
      <div className="relative flex h-full flex-col overflow-hidden">
        {isLargeScreen ? (
          <div className="grid h-full grid-cols-3 gap-2 overflow-hidden">
            {COLUMNS.map((colId) => (
              <BoardColumn
                key={colId}
                id={colId}
                title={COLUMN_LABELS[colId]}
                items={tasksByColumn[colId]}
                overId={null}
                ghost={
                  crossColumnDrag && dragOver?.colId === colId && activeItem
                    ? { item: activeItem, beforeId: dragOver.beforeId }
                    : null
                }
                hideId={
                  crossColumnDrag && activeItem?.status === colId
                    ? activeItem.id
                    : null
                }
                onDelete={deleteTask}
                onEdit={onEdit}
                onCreate={onCreate}
              />
            ))}
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1">
              <div
                onScroll={(event) => trackScroll(event.currentTarget)}
                className="flex h-full snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {COLUMNS.map((colId) => (
                  <div
                    key={colId}
                    ref={(node) => {
                      laneRefs.current[colId] = node;
                    }}
                    className="h-full w-[85%] max-w-[420px] shrink-0 snap-start"
                  >
                    <BoardColumn
                      id={colId}
                      title={COLUMN_LABELS[colId]}
                      items={tasksByColumn[colId]}
                      overId={null}
                      ghost={
                        crossColumnDrag &&
                        dragOver?.colId === colId &&
                        activeItem
                          ? { item: activeItem, beforeId: dragOver.beforeId }
                          : null
                      }
                      hideId={
                        crossColumnDrag && activeItem?.status === colId
                          ? activeItem.id
                          : null
                      }
                      onDelete={deleteTask}
                      onEdit={onEdit}
                      onCreate={onCreate}
                    />
                  </div>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-background to-transparent" />
            </div>
            <div className="flex shrink-0 items-center justify-center gap-1.5 pt-2.5 pb-1">
              {COLUMNS.map((colId) => (
                <button
                  key={colId}
                  type="button"
                  aria-label={`Show ${COLUMN_LABELS[colId]}`}
                  aria-current={activeLane === colId}
                  onClick={() => revealLane(colId)}
                  className={cn(
                    "h-1.5 rounded-full outline-none transition-all",
                    "focus-visible:ring-2 focus-visible:ring-ring/50",
                    activeLane === colId
                      ? "w-3.5 bg-foreground/50"
                      : "w-1.5 bg-foreground/15 hover:bg-foreground/30",
                  )}
                />
              ))}
            </div>
          </div>
        )}

        {showMobileDropZones && (
          <div className="fixed inset-x-0 bottom-0 z-100 animate-in px-4 pb-8 slide-in-from-bottom-full duration-200">
            <div className="flex h-20 w-full gap-1.5 rounded-3xl bg-background/80 p-1.5 shadow-2xl ring-1 ring-border backdrop-blur-xl">
              {COLUMNS.map((colId) => (
                <MobileDropZone
                  key={colId}
                  colId={colId}
                  label={COLUMN_LABELS[colId]}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeId && activeItem ? (
          <div className="pointer-events-none scale-70 opacity-90 lg:scale-100">
            <BoardItem item={activeItem} isOverlay disabled />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};

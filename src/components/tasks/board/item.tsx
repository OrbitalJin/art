import type React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, Link2, Pencil, Trash2, Undo2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { EnergyLevel, UrgencyMeter } from "@/components/tasks/task-badges";
import { taskActionClassName } from "@/components/tasks/task-styles";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import type { Task } from "@/lib/store/tasks/types";
import { isDueToday, isOverdue } from "@/lib/tasks/filters";
import { useTaskCompletion } from "@/hooks/use-task-completion";

interface Props {
  item: Task;
  onDelete?: (id: string) => void;
  onEdit?: (task: Task) => void;
  isOverlay?: boolean;
  disabled?: boolean;
}

const stop = (event: React.SyntheticEvent) => event.stopPropagation();

interface CardBodyProps {
  item: Task;
  completed: boolean;
  blocked: boolean;
  unmet: number;
  onToggle?: () => void;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
  showActions?: boolean;
  actionsVisible?: boolean;
}

const BoardCardBody: React.FC<CardBodyProps> = ({
  item,
  completed,
  blocked,
  unmet,
  onToggle,
  onEdit,
  onDelete,
  showActions = true,
  actionsVisible = false,
}) => {
  const today = isDueToday(item);
  const overdue = isOverdue(item);
  const dueLabel = item.due
    ? format(new Date(item.due), "MMM d").toLowerCase()
    : null;

  const hasMeta = Boolean(
    dueLabel || blocked || item.urgency || item.energy,
  );

  return (
    <>
      <p
        className={cn(
          "pr-14 text-xs leading-snug text-content-primary",
          completed && "text-content-tertiary line-through",
        )}
      >
        {item.title}
      </p>

      {item.description ? (
        <p
          className={cn(
            "mt-1 line-clamp-2 whitespace-pre-line text-2xs leading-relaxed text-content-secondary",
            completed && "text-content-tertiary",
          )}
        >
          {item.description}
        </p>
      ) : null}

      {hasMeta ? (
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-3xs text-content-tertiary">
          {dueLabel ? (
            <span
              className={cn(
                "shrink-0 font-mono text-3xs",
                (today || overdue) && "text-primary",
              )}
            >
              {overdue ? `overdue · ${dueLabel}` : today ? "today" : dueLabel}
            </span>
          ) : null}

          {blocked ? (
            <span className="flex shrink-0 items-center gap-1 font-mono text-3xs text-destructive">
              <Link2 strokeWidth={1.75} className="size-2.5" />
              {unmet} waiting
            </span>
          ) : null}

          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            <UrgencyMeter urgency={item.urgency} />
            <EnergyLevel energy={item.energy} />
          </span>
        </div>
      ) : null}

      {showActions ? (
        <div
          className={cn(
            "absolute right-1 top-1 flex items-center gap-0.5 rounded-md bg-card",
            "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100",
            actionsVisible && "opacity-100",
          )}
          onPointerDown={stop}
          onClick={stop}
        >
          <button
            type="button"
            aria-label={completed ? "Mark as not done" : "Mark as done"}
            onClick={(event) => {
              event.stopPropagation();
              onToggle?.();
            }}
            className={taskActionClassName}
          >
            {completed ? (
              <Undo2 strokeWidth={1.75} className="size-3" />
            ) : (
              <Check strokeWidth={2} className="size-3" />
            )}
          </button>
          <button
            type="button"
            aria-label="Edit task"
            onClick={() => onEdit?.(item)}
            className={taskActionClassName}
          >
            <Pencil strokeWidth={1.75} className="size-3" />
          </button>
          <button
            type="button"
            aria-label="Delete task"
            onClick={() => onDelete?.(item.id)}
            className={cn(
              taskActionClassName,
              "hover:bg-destructive/10 hover:text-destructive",
            )}
          >
            <Trash2 strokeWidth={1.75} className="size-3" />
          </button>
        </div>
      ) : null}
    </>
  );
};

/** A sortable card in a lane: the stream's record, compacted. */
export const BoardItem: React.FC<Props> = ({
  item,
  onDelete,
  onEdit,
  isOverlay = false,
  disabled = false,
}) => {
  const tasks = useTasksStore((state) => state.tasks);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: disabled || isOverlay,
    transition: { duration: 150, easing: "ease-out" },
    data: { type: "task", task: item, status: item.status },
  });

  const { completed, blocked, unmet, toggle } = useTaskCompletion(
    item,
    tasks,
  );

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition: transition || "transform 150ms ease-out",
    opacity: isDragging ? 0.3 : 1,
  };

  const sortableProps =
    disabled || isOverlay ? {} : { ...attributes, ...listeners };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...sortableProps}
      className={cn(
        "group relative w-full min-w-0 rounded-2xl border border-border/60 bg-card px-2.5 py-2",
        "transition-[border-color,background-color] duration-150 hover:border-border hover:bg-accent/30",
        disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        isOverlay && "z-50 cursor-grabbing shadow-lg ring-1 ring-primary/40",
      )}
    >
      <BoardCardBody
        item={item}
        completed={completed}
        blocked={blocked}
        unmet={unmet}
        onToggle={toggle}
        onEdit={onEdit}
        onDelete={onDelete}
        actionsVisible={isOverlay}
      />
    </div>
  );
};

/** The drop placeholder shown in a lane while a card is dragged over it. */
export const BoardItemGhost: React.FC<{ item: Task }> = ({ item }) => {
  const tasks = useTasksStore((state) => state.tasks);
  const { completed, blocked, unmet } = useTaskCompletion(item, tasks);

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none w-full min-w-0 rounded-2xl border border-dashed border-border/70 bg-card/50 px-2.5 py-2",
        "opacity-50",
      )}
    >
      <BoardCardBody
        item={item}
        completed={completed}
        blocked={blocked}
        unmet={unmet}
        showActions={false}
      />
    </div>
  );
};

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

  const today = isDueToday(item);
  const overdue = isOverdue(item);
  const dueLabel = item.due
    ? format(new Date(item.due), "MMM d").toLowerCase()
    : null;

  const hasMeta = Boolean(
    dueLabel || blocked || item.urgency || item.energy,
  );

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition: transition || "transform 150ms ease-out",
    opacity: isDragging ? 0.3 : 1,
  };

  const sortableProps =
    disabled || isOverlay ? {} : { ...attributes, ...listeners };

  const stop = (event: React.SyntheticEvent) => event.stopPropagation();


  return (
    <div
      ref={setNodeRef}
      style={style}
      {...sortableProps}
      className={cn(
        "group relative w-full min-w-0 rounded-2xl border border-border/60 bg-card px-2.5 py-2",
        "transition-[border-color,box-shadow] duration-150 hover:border-border",
        disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        isOverlay && "z-50 cursor-grabbing border-primary/40 shadow-lg",
      )}
    >
      <p
        className={cn(
          "pr-14 text-[12px] leading-snug text-foreground/95",
          completed && "text-muted-foreground/60 line-through",
        )}
      >
        {item.title}
      </p>

      {item.description ? (
        <p
          className={cn(
            "mt-1 line-clamp-2 whitespace-pre-line text-[10.5px] leading-relaxed text-muted-foreground/70",
            completed && "text-muted-foreground/45",
          )}
        >
          {item.description}
        </p>
      ) : null}

      {hasMeta ? (
      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[9.5px] text-muted-foreground/60">
        {dueLabel ? (
          <span
            className={cn(
              "shrink-0 font-mono text-[9px]",
              (today || overdue) && "text-amber-500",
            )}
          >
            {overdue ? `overdue · ${dueLabel}` : today ? "today" : dueLabel}
          </span>
        ) : null}

        {blocked ? (
          <span className="flex shrink-0 items-center gap-1 font-mono text-[9px] text-destructive">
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

      <div
        className={cn(
          "absolute right-1 top-1 flex items-center gap-0.5 rounded-[6px] bg-card",
          "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100",
          isOverlay && "opacity-100",
        )}
        onPointerDown={stop}
        onClick={stop}
      >
        <button
          type="button"
          aria-label={completed ? "Mark as not done" : "Mark as done"}
          onClick={(event) => {
            event.stopPropagation();
            toggle();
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
    </div>
  );
};

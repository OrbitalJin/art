import {
  Check,
  Link2,
  Pause,
  Pencil,
  Play,
  Trash2,
  Undo2,

  type LucideIcon,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { EnergyLevel, UrgencyMeter } from "@/components/tasks/task-badges";
import { taskActionClassName } from "@/components/tasks/task-styles";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import {
  COLUMN_LABELS,
  type Task,
  type TaskStatus,
} from "@/lib/store/tasks/types";
import { isDueToday, isOverdue } from "@/lib/tasks/filters";
import { useTaskCompletion } from "@/hooks/use-task-completion";

interface Props {
  task: Task;
  allTasks: Task[];
  projectName?: string;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

/** The one status switch a card offers: start it, or send it back. */
interface MoveAction {
  to: TaskStatus;
  label: string;
  hint: string;
  Icon: LucideIcon;
}

/**
 * The one task card. The body carries the record; completion, edit and delete
 * live in a hover cluster so the text starts at the card's own edge.
 */
export const TaskCard: React.FC<Props> = ({
  task,
  allTasks,
  projectName,
  onEdit,
  onDelete,
}) => {
  const moveTask = useTasksStore((state) => state.moveTask);

  const { completed, blocked, unmet, toggle } = useTaskCompletion(
    task,
    allTasks,
  );

  // Backlog starts work, in progress sends it back. Done rows are quiet lines
  // in the stream, so they get no move action.
  const move: MoveAction | null =
    task.status === "backlog"
      ? {
          to: "inProgress",
          label: "Start task",
          hint: `Move to ${COLUMN_LABELS.inProgress}`,
          Icon: Play,
        }
      : task.status === "inProgress"
        ? {
            to: "backlog",
            label: "Move to backlog",
            hint: `Move to ${COLUMN_LABELS.backlog}`,
            Icon: Pause,
          }
        : null;

  const today = isDueToday(task);
  const overdue = isOverdue(task);
  const dueLabel = task.due
    ? format(new Date(task.due), "MMM d").toLowerCase()
    : null;

  const hasMeta = Boolean(
    projectName || dueLabel || blocked || task.urgency || task.energy,
  );


  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onEdit(task)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onEdit(task);
      }}
      className={cn(
        "group relative w-full min-w-0 cursor-pointer select-none rounded-2xl border border-border/60 bg-card px-3 py-2.5",
        "outline-none transition-colors hover:border-border",
        "focus-visible:ring-2 focus-visible:ring-ring/50",
      )}
    >
      <p
        className={cn(
          "pr-16 text-[13px] font-normal leading-snug text-foreground/95",
          move ? "pr-28" : null,
          completed && "text-muted-foreground/60 line-through",
        )}
      >
        {task.title}
      </p>

      {task.description ? (
        <p
          className={cn(
            "mt-1 line-clamp-1 text-[11.5px] leading-relaxed text-muted-foreground/70",
            completed && "text-muted-foreground/45",
          )}
        >
          {task.description}
        </p>
      ) : null}

      {hasMeta ? (
      <div className="mt-1.5 flex min-w-0 items-center gap-2 text-[10.5px] text-muted-foreground/65">
        {projectName ? (
          <>
            <span className="max-w-32 truncate">{projectName}</span>
            <span aria-hidden className="size-0.5 rounded-full bg-current" />
          </>
        ) : null}

        {dueLabel ? (
          <span
            className={cn(
              "shrink-0 font-mono text-[9.5px]",
              (today || overdue) && "text-amber-500",
            )}
          >
            {overdue ? `overdue · ${dueLabel}` : today ? "today" : dueLabel}
          </span>
        ) : null}

        {blocked ? (
          <span className="flex shrink-0 items-center gap-1 font-mono text-[9.5px] text-destructive">
            <Link2 strokeWidth={1.75} className="size-2.5" />
            {unmet} waiting
          </span>
        ) : null}

        <span className="ml-auto flex shrink-0 items-center gap-2">
          <UrgencyMeter urgency={task.urgency} />
          <EnergyLevel energy={task.energy} />
        </span>
      </div>
      ) : null}

      <div
        className={cn(
          "absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-[6px] bg-card",
          "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100",
        )}
        onClick={stop}
        onKeyDown={stop}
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
        {move ? (
          <button
            type="button"
            aria-label={move.label}
            title={move.hint}
            onClick={() => moveTask(task.id, move.to)}
            className={taskActionClassName}
          >
            <move.Icon strokeWidth={1.75} className="size-3" />
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Edit task"
          onClick={() => onEdit(task)}
          className={taskActionClassName}
        >
          <Pencil strokeWidth={1.75} className="size-3" />
        </button>
        <button
          type="button"
          aria-label="Delete task"
          onClick={() => onDelete(task.id)}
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

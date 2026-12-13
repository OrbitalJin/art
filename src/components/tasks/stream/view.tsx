import { useState } from "react";
import { Check, ChevronRight, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { COLUMN_LABELS, type Project, type Task } from "@/lib/store/tasks/types";
import { TaskCard } from "./card";

interface Props {
  tasks: Task[];
  allTasks: Task[];
  projects: Project[];
  showProject: boolean;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}

const byPosition = (a: Task, b: Task) => a.position - b.position;

type GroupId = "inProgress" | "backlog" | "completed";

/**
 * A status group: one quiet header row (dot, label, hairline out to the count,
 * chevron) that collapses the work under it.
 */
const Group: React.FC<{
  label: string;
  tone: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}> = ({ label, tone, count, open, onToggle, children }) => (
  <section className="mt-2 first:mt-0">
    {/* Pinned so a scrolled row never gets sliced at the top edge. */}
    <div className="sticky top-0 z-10 bg-background pb-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "group/head flex h-7 w-full items-center gap-2 rounded-[6px] px-1.5",
          "text-left outline-none transition-colors hover:bg-accent",
          "focus-visible:ring-2 focus-visible:ring-ring/50",
        )}
      >
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", tone)}
        />
        <span className="text-[11.5px] font-medium text-foreground/70 transition-colors group-hover/head:text-foreground">
          {label}
        </span>
        <span aria-hidden className="h-px min-w-3 flex-1 bg-border/60" />
        <span className="font-mono text-[9.5px] tabular-nums text-muted-foreground/50">
          {count}
        </span>
        <ChevronRight
          strokeWidth={1.75}
          className={cn(
            "size-3 shrink-0 text-muted-foreground/40 transition-transform duration-200",
            "group-hover/head:text-muted-foreground/70",
            open && "rotate-90",
          )}
        />
      </button>
    </div>
    {open && children ? (
      <div className="flex flex-col gap-1.5">{children}</div>
    ) : null}
  </section>
);

/** The list view: status groups, cards for open work, quiet lines for done. */
export const TaskStream: React.FC<Props> = ({
  tasks,
  allTasks,
  projects,
  showProject,
  onEdit,
  onDelete,
  onCreate,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<GroupId, boolean>>({
    inProgress: true,
    backlog: true,
    completed: false,
  });
  const toggleGroup = (id: GroupId) =>
    setOpenGroups((groups) => ({ ...groups, [id]: !groups[id] }));
  const moveTask = useTasksStore((state) => state.moveTask);

  const inProgress = tasks
    .filter((task) => task.status === "inProgress")
    .sort(byPosition);
  const backlog = tasks
    .filter((task) => task.status === "backlog")
    .sort(byPosition);
  const completed = tasks
    .filter((task) => task.status === "completed")
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));

  const nameOf = (task: Task) =>
    showProject
      ? projects.find((project) => project.id === task.projectId)?.name
      : undefined;

  if (tasks.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 pb-10">
        <p className="text-[12.5px] text-muted-foreground/60">
          No tasks in this view.
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="text-[11.5px] font-medium text-foreground/80 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          Add the first one
        </button>
      </div>
    );
  }

  // The list fades into the dock at the bottom. The top stays crisp: the
  // pinned group header already owns that edge, so a top mask would wash it
  // out. pb-10 clears the 40px fade, keeping the last card whole at the end.
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto scroll-fade-y pb-10 [--scroll-fade-t-size:0px]">
      {backlog.length > 0 ? (
        <Group
          label="Backlog"
          tone="bg-muted-foreground/25"
          count={backlog.length}
          open={openGroups.backlog}
          onToggle={() => toggleGroup("backlog")}
        >
          {backlog.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              allTasks={allTasks}
              projectName={nameOf(task)}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </Group>
      ) : null}

      {inProgress.length > 0 ? (
        <Group
          label={COLUMN_LABELS.inProgress}
          tone="bg-emerald-500"
          count={inProgress.length}
          open={openGroups.inProgress}
          onToggle={() => toggleGroup("inProgress")}
        >
          {inProgress.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              allTasks={allTasks}
              projectName={nameOf(task)}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </Group>
      ) : null}

      {completed.length > 0 ? (
        <Group
          label="Done"
          tone="bg-muted-foreground/25"
          count={completed.length}
          open={openGroups.completed}
          onToggle={() => toggleGroup("completed")}
        >
          {completed.map((task) => (
            <div
              key={task.id}
              role="button"
              tabIndex={0}
              onClick={() => onEdit(task)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onEdit(task);
              }}
              className={cn(
                "group flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[5px] px-1.5",
                "text-[11.5px] text-muted-foreground/60 outline-none",
                "transition-colors hover:bg-accent hover:text-accent-foreground",
                "focus-visible:ring-2 focus-visible:ring-ring/50",
              )}
            >
              <Check
                strokeWidth={2.5}
                className="size-3 shrink-0 text-emerald-500/80"
              />
              <span className="min-w-0 flex-1 truncate line-through decoration-muted-foreground/30">
                {task.title}
              </span>
              {nameOf(task) ? (
                <span className="shrink-0 font-mono text-[9px] text-muted-foreground/40">
                  {nameOf(task)}
                </span>
              ) : null}
              <button
                type="button"
                aria-label="Mark as not done"
                onClick={(event) => {
                  event.stopPropagation();
                  moveTask(task.id, "inProgress");
                }}
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-[5px] text-muted-foreground/50",
                  "opacity-0 outline-none transition-opacity transition-colors",
                  "hover:bg-accent hover:text-accent-foreground group-hover:opacity-100",
                  "focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50",
                )}
              >
                <Undo2 strokeWidth={1.75} className="size-3" />
              </button>
            </div>
          ))}
        </Group>
      ) : null}
    </div>
  );
};

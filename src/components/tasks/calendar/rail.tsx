import { format } from "date-fns";
import { Plus } from "lucide-react";
import { DockedRail, type InspectorTab } from "@/components/rail/docked-rail";
import { useCalendar } from "@/hooks/use-calendar";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import type { Project, Task } from "@/lib/store/tasks/types";
import { TaskCard } from "../stream/card";

interface Props {
  tasks: Task[];
  allTasks: Task[];
  projects: Project[];
  showProject: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskClick: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onDayClick?: (day: Date) => void;
}

/**
 * The calendar's day inspector: the selected day's tasks in the same cards as
 * the stream, with one add action at the foot. It lives in the page rail so
 * the month keeps its full height and the frame owns open/collapse.
 */
export const CalendarRail: React.FC<Props> = ({
  tasks,
  allTasks,
  projects,
  showProject,
  open,
  onOpenChange,
  onTaskClick,
  onDeleteTask,
  onDayClick,
}) => {
  const selected = useTasksStore((state) => state.calendarDay);
  const month = useTasksStore((state) => state.calendarMonth);
  const { getTasksForDay } = useCalendar(tasks, month);
  const selectedTasks = getTasksForDay(selected);

  const nameOf = (task: Task) =>
    showProject
      ? projects.find((project) => project.id === task.projectId)?.name
      : undefined;

  const tabs: InspectorTab[] = [
    {
      id: "day",
      label: "Day",
      panel: (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex h-[2.1875rem] shrink-0 items-center gap-2 border-b border-border px-3">
            <span className="text-[11.5px] font-medium text-foreground">
              {format(selected, "EEEE")}
            </span>
            <span className="font-mono text-3xs text-content-secondary">
              {format(selected, "d MMM").toLowerCase()}
            </span>
            <span className="font-mono text-3xs text-content-secondary">
              {selectedTasks.length}
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto scroll-fade-y p-3">
            {selectedTasks.length > 0 ? (
              selectedTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  allTasks={allTasks}
                  projectName={nameOf(task)}
                  onEdit={onTaskClick}
                  onDelete={onDeleteTask}
                />
              ))
            ) : (
              <p className="pt-1 text-[11px] text-content-secondary">
                Nothing due this day.
              </p>
            )}
          </div>

          <div className="shrink-0 px-3 pb-3">
            <button
              type="button"
              onClick={() => onDayClick?.(selected)}
              className="flex h-7 w-full items-center gap-1.5 rounded-[6px] px-1 text-[11px] text-content-secondary outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <Plus strokeWidth={1.75} className="size-3" />
              Add to {format(selected, "EEEE")}
            </button>
          </div>
        </div>
      ),
    },
  ];

  return (
    <DockedRail
      label="Calendar"
      tabs={tabs}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};

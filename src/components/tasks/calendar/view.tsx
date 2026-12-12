import React from "react";
import { format, isSameDay, isSameMonth, isToday as isTodayDate } from "date-fns";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarRail } from "@/components/ui/sidebar";
import { useCalendar } from "@/hooks/use-calendar";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import type { Project, Task } from "@/lib/store/tasks/types";
import { TaskCard } from "../stream/card";

interface Props {
  tasks: Task[];
  allTasks: Task[];
  projects: Project[];
  showProject: boolean;
  onTaskClick: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onDayClick?: (day: Date) => void;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const MonthCell: React.FC<{
  day: Date;
  currentMonth: Date;
  tasks: Task[];
  selected: boolean;
  onSelect: (day: Date) => void;
}> = ({ day, currentMonth, tasks, selected, onSelect }) => {
  const inMonth = isSameMonth(day, currentMonth);
  const today = isTodayDate(day);
  const overflow = tasks.length - 2;

  return (
    <button
      type="button"
      onClick={() => onSelect(day)}
      aria-label={`${format(day, "MMMM d")}, ${tasks.length} tasks`}
      aria-pressed={selected}
      className={cn(
        "flex min-h-16 flex-col gap-1 border-b border-r border-border/40 p-2 text-left",
        "[&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0",
        "outline-none transition-colors hover:bg-accent/25 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
        !inMonth && "opacity-40",
        selected && "bg-accent/30",
        today && "bg-amber-500/5",
      )}
    >
      <span
        className={cn(
          "font-mono text-[9.5px] tabular-nums text-muted-foreground/75",
          today && "text-amber-500",
        )}
      >
        {format(day, "d")}
      </span>

      <span className="flex min-h-0 flex-col gap-0.5 overflow-hidden">
        {tasks.slice(0, 2).map((task) => (
          <span
            key={task.id}
            className={cn(
              "truncate rounded-[4px] px-1 text-[10px] leading-[15px] text-foreground/75",
              task.status === "completed" &&
                "text-muted-foreground/50 line-through",
            )}
          >
            {task.title}
          </span>
        ))}
        {overflow > 0 ? (
          <span className="px-1 font-mono text-[8px] text-muted-foreground/45">
            +{overflow}
          </span>
        ) : null}
      </span>
    </button>
  );
};

/**
 * Month on the left, the selected day beside it. The month's own controls live
 * in the sidebar, so the grid owns the full height of the page. The day panel's
 * border is its handle: pressing it slides the panel in or out.
 */
export const CalendarView: React.FC<Props> = ({
  tasks,
  allTasks,
  projects,
  showProject,
  onTaskClick,
  onDeleteTask,
  onDayClick,
}) => {
  const month = useTasksStore((state) => state.calendarMonth);
  const selected = useTasksStore((state) => state.calendarDay);
  const setSelected = useTasksStore((state) => state.setCalendarDay);
  const railOpen = useUIStateStore(
    (state) => state.tasksState.calendarRailOpen,
  );
  const setTasksState = useUIStateStore((state) => state.setTasksState);
  const setRailOpen = (open: boolean) =>
    setTasksState({ calendarRailOpen: open });

  const { days, getTasksForDay } = useCalendar(tasks, month);

  const selectedTasks = getTasksForDay(selected);

  const nameOf = (task: Task) =>
    showProject
      ? projects.find((project) => project.id === task.projectId)?.name
      : undefined;

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 transition-[gap] duration-200 ease-linear",
        railOpen ? "gap-2" : "gap-0",
      )}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/50">
        <div className="grid shrink-0 grid-cols-7 border-b border-border/40">
          {WEEKDAYS.map((label) => (
            <div
              key={label}
              className="flex h-6 items-center justify-center font-mono text-[8.5px] text-muted-foreground/45"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid min-h-0 flex-1 auto-rows-[minmax(64px,1fr)] grid-cols-7">
          {days.map((day) => (
            <MonthCell
              key={day.toISOString()}
              day={day}
              currentMonth={month}
              tasks={getTasksForDay(day)}
              selected={isSameDay(day, selected)}
              onSelect={setSelected}
            />
          ))}
        </div>
      </div>

      {/* The day panel keeps a column of its own, so the month never moves
          under it, and its border is the handle: pressing that border is the
          only way in or out, open or closed. */}
      <div
        className={cn(
          "relative hidden shrink-0 transition-[width] duration-200 ease-linear lg:block",
          railOpen ? "w-[300px]" : "w-0",
        )}
      >
        <SidebarRail
          side="right"
          state={railOpen ? "expanded" : "collapsed"}
          aria-label={railOpen ? "Hide day panel" : "Show day panel"}
          aria-expanded={railOpen}
          title={railOpen ? "Hide day panel" : "Show day panel"}
          onClick={() => setRailOpen(!railOpen)}
        />

        <aside
          inert={!railOpen}
          className={cn(
            "absolute inset-y-0 left-0 flex w-[300px] flex-col rounded-2xl border border-border/50 p-3",
            "transition-[transform,opacity] duration-200 ease-out",
            railOpen
              ? "translate-x-0 opacity-100"
              : "pointer-events-none translate-x-[calc(100%+0.5rem)] opacity-0",
          )}
        >
          <div className="flex h-7 shrink-0 items-baseline gap-2 pb-1">
            <span className="text-[12px] font-medium text-foreground/85">
              {format(selected, "EEEE")}
            </span>
            <span className="font-mono text-[9.5px] text-muted-foreground/50">
              {format(selected, "d MMM").toLowerCase()}
            </span>
            <span className="font-mono text-[9px] text-muted-foreground/45">
              {selectedTasks.length}
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto scroll-fade-y pb-1">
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
              <p className="pt-1 text-[11px] text-muted-foreground/50">
                Nothing due this day.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onDayClick?.(selected)}
            className="mt-1 flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] px-1 text-[10.5px] text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <Plus strokeWidth={1.75} className="size-3" />
            Add to {format(selected, "EEEE")}
          </button>
        </aside>
      </div>
    </div>
  );
};

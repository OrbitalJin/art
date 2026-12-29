import React from "react";
import { format, isSameDay, isSameMonth, isToday as isTodayDate } from "date-fns";
import { cn } from "@/lib/utils";
import { useCalendar } from "@/hooks/use-calendar";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import type { Task } from "@/lib/store/tasks/types";

interface Props {
  tasks: Task[];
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
        "outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
        !inMonth && "opacity-40",
        selected && "bg-accent",
        today && "bg-amber-500/5",
      )}
    >
      <span
        className={cn(
          "font-mono text-xs tabular-nums text-content-tertiary",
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
              "truncate rounded-none px-1 text-xs leading-[0.9375rem] transition-colors",
              task.status === "completed"
                ? "text-content-tertiary line-through"
                : selected
                  ? "text-foreground"
                  : "text-content-secondary",
            )}
          >
            {task.title}
          </span>
        ))}
        {overflow > 0 ? (
          <span className="px-1 font-mono text-xs text-content-tertiary">
            +{overflow}
          </span>
        ) : null}
      </span>
    </button>
  );
};

/**
 * The month grid owns the full height of the page; the selected day and its
 * tasks live in the page inspector rail.
 */
export const CalendarView: React.FC<Props> = ({ tasks }) => {
  const month = useTasksStore((state) => state.calendarMonth);
  const selected = useTasksStore((state) => state.calendarDay);
  const setSelected = useTasksStore((state) => state.setCalendarDay);

  const { days, getTasksForDay } = useCalendar(tasks, month);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-none">
      <div className="grid h-[2.1875rem] shrink-0 grid-cols-7 border-b border-border">
        {WEEKDAYS.map((label) => (
          <div
            key={label}
            className="flex h-full items-center justify-center font-mono text-xs text-content-tertiary"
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
  );
};

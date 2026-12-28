import { differenceInCalendarDays, startOfDay } from "date-fns";
import { hasUnmetDependencies } from "./dependency-utils";
import {
  COLUMNS,
  type ProjectScope,
  type Task,
  type TaskFilter,
} from "@/lib/store/tasks/types";

/** Tasks in a real board column; unknown legacy statuses render nowhere. */
export const isTaskInColumn = (task: Task): boolean =>
  COLUMNS.some((column) => column === task.status);

const dayOf = (value?: string) => (value ? startOfDay(new Date(value)) : null);

const daysFromToday = (task: Task): number | null => {
  const day = dayOf(task.due);
  if (!day) return null;
  return differenceInCalendarDays(day, startOfDay(new Date()));
};

export const isDueToday = (task: Task) => daysFromToday(task) === 0;

export const isOverdue = (task: Task) => {
  const days = daysFromToday(task);
  return days !== null && days < 0;
};

export const isDueThisWeek = (task: Task) => {
  const days = daysFromToday(task);
  return days !== null && days >= 0 && days < 7;
};

/**
 * A quick view. "Today" keeps overdue tasks, because a task that slipped is
 * still work for today; "This week" does the same.
 */
export const matchesFilter = (
  task: Task,
  filter: TaskFilter,
  allTasks: Task[],
): boolean => {
  switch (filter) {
    case "today":
      return isDueToday(task) || isOverdue(task);
    case "week":
      return isDueThisWeek(task) || isOverdue(task);
    case "blocked":
      return hasUnmetDependencies(task, allTasks);
    case "nodate":
      return !task.due;
    default:
      return true;
  }
};

export const matchesScope = (task: Task, scope: ProjectScope): boolean => {
  if (scope === "all") return true;
  if (scope === "inbox") return !task.projectId;
  return task.projectId === scope;
};

export const matchesQuery = (task: Task, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    task.title.toLowerCase().includes(needle) ||
    (task.description ?? "").toLowerCase().includes(needle)
  );
};

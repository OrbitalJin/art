import { useMemo } from "react";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { hasUnmetDependencies } from "@/lib/tasks/dependency-utils";
import {
  isDueToday,
  isOverdue,
  isTaskInColumn,
  matchesFilter,
} from "@/lib/tasks/filters";
/**
 * Counts for the sidebar and its foot line. Always computed over every task,
 * not the visible slice, so the numbers do not change when you filter.
 * Completed tasks are included so each count matches the board, stream and
 * calendar, which all show completed work too.
 */
export const useTaskCounts = () => {
  const tasks = useTasksStore((state) => state.tasks);

  return useMemo(() => {
    const columnTasks = tasks.filter(isTaskInColumn);
    const byProject = new Map<string, number>();
    let inbox = 0;

    for (const task of columnTasks) {
      if (task.projectId) {
        byProject.set(task.projectId, (byProject.get(task.projectId) ?? 0) + 1);
      } else {
        inbox += 1;
      }
    }

    return {
      all: columnTasks.length,
      inbox,
      byProject,
      due: columnTasks.filter((task) => isDueToday(task) || isOverdue(task))
        .length,
      blocked: columnTasks.filter((task) =>
        hasUnmetDependencies(task, tasks),
      ).length,
      views: {
        today: columnTasks.filter((task) =>
          matchesFilter(task, "today", tasks),
        ).length,
        week: columnTasks.filter((task) => matchesFilter(task, "week", tasks))
          .length,
        blocked: columnTasks.filter((task) =>
          matchesFilter(task, "blocked", tasks),
        ).length,
        nodate: columnTasks.filter((task) =>
          matchesFilter(task, "nodate", tasks),
        ).length,
      },
    };
  }, [tasks]);
};

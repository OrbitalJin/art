import { useMemo } from "react";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { hasUnmetDependencies } from "@/lib/tasks/dependency-utils";
import { isDueToday, isOverdue, matchesFilter } from "@/lib/tasks/filters";

/**
 * Counts for the sidebar and its foot line. Always computed over every task,
 * not the visible slice, so the numbers do not change when you filter.
 */
export const useTaskCounts = () => {
  const tasks = useTasksStore((state) => state.tasks);

  return useMemo(() => {
    const open = tasks.filter((task) => task.status !== "completed");
    const byProject = new Map<string, number>();
    let inbox = 0;

    for (const task of open) {
      if (task.projectId) {
        byProject.set(task.projectId, (byProject.get(task.projectId) ?? 0) + 1);
      } else {
        inbox += 1;
      }
    }

    return {
      all: open.length,
      inbox,
      byProject,
      due: open.filter((task) => isDueToday(task) || isOverdue(task)).length,
      blocked: open.filter((task) => hasUnmetDependencies(task, tasks)).length,
      views: {
        today: open.filter((task) => matchesFilter(task, "today", tasks)).length,
        week: open.filter((task) => matchesFilter(task, "week", tasks)).length,
        blocked: open.filter((task) => matchesFilter(task, "blocked", tasks))
          .length,
        nodate: open.filter((task) => matchesFilter(task, "nodate", tasks))
          .length,
      },
    };
  }, [tasks]);
};

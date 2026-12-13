import { toast } from "sonner";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import type { Task } from "@/lib/store/tasks/types";
import {
  getUnmetDependencies,
  hasUnmetDependencies,
} from "@/lib/tasks/dependency-utils";

/**
 * Completion state and the toggle used by every task card: finishing a task
 * is refused while its dependencies are open, un-finishing sends it back to
 * in-progress.
 */
export const useTaskCompletion = (task: Task, allTasks: Task[]) => {
  const moveTask = useTasksStore((state) => state.moveTask);
  const completed = task.status === "completed";
  const blocked = !completed && hasUnmetDependencies(task, allTasks);
  const unmet = blocked ? getUnmetDependencies(task, allTasks).length : 0;

  const toggle = () => {
    if (completed) {
      moveTask(task.id, "inProgress");
      return;
    }

    const unmetDependencies = getUnmetDependencies(task, allTasks);
    if (unmetDependencies.length > 0) {
      toast.error("Cannot complete task", {
        description: `Unmet dependencies: ${unmetDependencies
          .map((dependency) => dependency.title)
          .join(", ")}`,
      });
      return;
    }

    moveTask(task.id, "completed");
  };

  return { completed, blocked, unmet, toggle };
};

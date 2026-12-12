import { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { type Task, type View } from "@/lib/store/tasks/types";
import { matchesFilter, matchesQuery, matchesScope } from "@/lib/tasks/filters";
import { shortcutKeys } from "@/lib/shortcuts";

const NEXT_VIEW: Record<View, View> = {
  stream: "board",
  board: "calendar",
  calendar: "stream",
};

export const useTaskManager = () => {
  const tasks = useTasksStore((state) => state.tasks);
  const projects = useTasksStore((state) => state.projects);
  const activeProjectId = useTasksStore((state) => state.activeProjectId);
  const inboxName = useTasksStore((state) => state.inboxName);
  const filter = useTasksStore((state) => state.filter);
  const currentView = useTasksStore((state) => state.currentView);
  const createTask = useTasksStore((state) => state.createTask);
  const updateTask = useTasksStore((state) => state.updateTask);
  const deleteTask = useTasksStore((state) => state.deleteTask);
  const setView = useTasksStore((state) => state.setView);

  const [query, setQuery] = useState("");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createTaskDate, setCreateTaskDate] = useState<Date | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useHotkey(shortcutKeys("toggleView"), () => setView(NEXT_VIEW[currentView]), {
    ignoreInputs: false,
  });

  // `?create=true` opens the dialog without an effect: the param is the state.
  const wantsCreate = searchParams.get("create") === "true";
  const isCreateDialogOpen = createOpen || wantsCreate;

  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          matchesScope(task, activeProjectId) &&
          matchesFilter(task, filter, tasks) &&
          matchesQuery(task, query),
      ),
    [tasks, activeProjectId, filter, query],
  );

  const handleCreateDialogOpenChange = (open: boolean) => {
    setCreateOpen(open);
    if (open) return;

    setCreateTaskDate(null);
    if (searchParams.has("create")) setSearchParams({}, { replace: true });
  };

  const handleCreateTaskForDay = (day: Date) => {
    setCreateTaskDate(day);
    setCreateOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsEditDialogOpen(true);
  };

  /**
   * The dock's one-line capture: the active project when one is scoped,
   * otherwise the inbox. Status is always backlog; the stream is where a task
   * gets promoted.
   */
  const quickCreate = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;

    const projectId = projects.some((p) => p.id === activeProjectId)
      ? activeProjectId
      : undefined;

    createTask({ title: trimmed, status: "backlog", projectId });
  };

  return {
    tasks: visibleTasks,
    allTasks: tasks,
    projects,
    inboxName,
    activeProjectId,
    filter,
    query,
    setQuery,
    currentView,
    setView,
    quickCreate,
    editingTask,
    isEditDialogOpen,
    setIsEditDialogOpen,
    isCreateDialogOpen,
    setIsCreateDialogOpen: handleCreateDialogOpenChange,
    createTaskDate,
    handleCreateTaskForDay,
    handleEditTask,
    createTask,
    updateTask,
    deleteTask,
  };
};

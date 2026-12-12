import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import type { Task } from "@/lib/store/tasks/types";
import { shortcutKeys } from "@/lib/shortcuts";

export const useTaskManager = () => {
  const tasks = useTasksStore((state) => state.tasks);
  const projects = useTasksStore((state) => state.projects);
  const activeProjectId = useTasksStore((state) => state.activeProjectId);
  const createTask = useTasksStore((state) => state.createTask);
  const updateTask = useTasksStore((state) => state.updateTask);
  const setView = useTasksStore((state) => state.setView);
  const currentView = useTasksStore((state) => state.currentView);

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [createTaskDate, setCreateTaskDate] = useState<Date | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Keyboard Shortcuts
  useHotkey(
    shortcutKeys("toggleView"),
    () => setView(currentView === "board" ? "calendar" : "board"),
    { ignoreInputs: false },
  );

  // Handle URL Trigger
  useEffect(() => {
    if (searchParams.get("create") === "true") {
      setIsCreateDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleCreateDialogOpenChange = (open: boolean) => {
    setIsCreateDialogOpen(open);
    if (!open) setCreateTaskDate(null);
  };

  const handleCreateTaskForDay = (day: Date) => {
    setCreateTaskDate(day);
    setIsCreateDialogOpen(true);
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) =>
      activeProjectId === "inbox"
        ? !task.projectId
        : task.projectId === activeProjectId,
    );
  }, [tasks, activeProjectId]);

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsEditDialogOpen(true);
  };

  return {
    tasks: filteredTasks,
    projects,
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
  };
};

import { useMemo } from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { cn } from "@/lib/utils";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useTaskManager } from "@/hooks/use-task-manager";
import { useFloatingControlsGhost } from "@/hooks/use-floating-controls-ghost";
import { shortcutKeys } from "@/lib/shortcuts";
import { TasksSidebarContent } from "@/components/tasks/sidebar/content";
import { FeatureSidebar } from "@/components/ui/feature-sidebar";
import { TaskStream } from "@/components/tasks/stream/view";
import { TaskDock } from "@/components/tasks/stream/dock";
import { TaskBoard } from "@/components/tasks/board/board";
import { CalendarView } from "@/components/tasks/calendar/view";
import {
  CreateTaskDialog,
  EditTaskDialog,
} from "@/components/tasks/dialogs/task";

export const Tasks = () => {
  const manager = useTaskManager();

  const tasksState = useUIStateStore((state) => state.tasksState);
  const setTasksState = useUIStateStore((state) => state.setTasksState);

  const isOpen = tasksState.sidebarOpen;
  const setIsOpen = (open: boolean) => setTasksState({ sidebarOpen: open });
  const ghost = useFloatingControlsGhost();

  const openCreate = () => manager.setIsCreateDialogOpen(true);

  // The page's own binding: opens the dialog without going through a URL, so
  // it never drops `?view=board`. The global shortcut still lands here too.
  useHotkey(shortcutKeys("newItem"), openCreate);

  const projectNames = useMemo(
    () => new Map(manager.projects.map((project) => [project.id, project.name])),
    [manager.projects],
  );

  const showProject = manager.activeProjectId === "all";
  const dockProject =
    manager.activeProjectId === "all" || manager.activeProjectId === "inbox"
      ? manager.inboxName
      : (projectNames.get(manager.activeProjectId) ?? manager.inboxName);

  return (
    <div className="relative flex min-w-0 flex-1 flex-row">
      <FeatureSidebar isOpen={isOpen} onOpenChange={setIsOpen} ghost={ghost}>
        <TasksSidebarContent
          onClose={() => setIsOpen(false)}
          query={manager.query}
          setQuery={manager.setQuery}
          onCreateTask={openCreate}
        />
      </FeatureSidebar>

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col pb-2 pr-2",
          // Open, the static sidebar's own margin owns the left edge; closed,
          // the page has to keep that same 8px gutter.
          !isOpen && "pl-2",
        )}
      >
        {manager.currentView === "stream" ? (
          <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col pt-2">
            <TaskStream
              tasks={manager.tasks}
              allTasks={manager.allTasks}
              projects={manager.projects}
              showProject={showProject}
              onEdit={manager.handleEditTask}
              onDelete={manager.deleteTask}
              onCreate={openCreate}
            />

            <TaskDock
              projectLabel={dockProject}
              onSubmit={manager.quickCreate}
              onOpenForm={openCreate}
            />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col pt-2">
            {manager.currentView === "board" ? (
              <TaskBoard
                tasks={manager.tasks}
                onEdit={manager.handleEditTask}
                onCreate={openCreate}
              />
            ) : (
              <CalendarView
                tasks={manager.tasks}
                allTasks={manager.allTasks}
                projects={manager.projects}
                showProject={showProject}
                onTaskClick={manager.handleEditTask}
                onDeleteTask={manager.deleteTask}
                onDayClick={manager.handleCreateTaskForDay}
              />
            )}
          </div>
        )}
      </div>

      <CreateTaskDialog
        open={manager.isCreateDialogOpen}
        onOpenChange={manager.setIsCreateDialogOpen}
        onCreate={manager.createTask}
        defaultDue={manager.createTaskDate}
      />

      {manager.editingTask ? (
        <EditTaskDialog
          task={manager.editingTask}
          open={manager.isEditDialogOpen}
          onOpenChange={manager.setIsEditDialogOpen}
          onUpdate={manager.updateTask}
        />
      ) : null}
    </div>
  );
};

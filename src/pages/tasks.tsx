import { useMemo, type ReactNode } from "react";
import { format } from "date-fns";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useTaskManager } from "@/hooks/use-task-manager";
import { useToday } from "@/hooks/use-today";
import { shortcutKeys } from "@/lib/shortcuts";
import { TasksSidebarContent } from "@/components/tasks/sidebar/content";
import { PageFrame } from "@/layout/frame";
import { TaskStream } from "@/components/tasks/stream/view";
import { TaskDock } from "@/components/tasks/stream/dock";
import { TaskBoard } from "@/components/tasks/board/board";
import { CalendarView } from "@/components/tasks/calendar/view";
import { CalendarRail } from "@/components/tasks/calendar/rail";
import { cn } from "@/lib/utils";
import {
  CreateTaskDialog,
  EditTaskDialog,
} from "@/components/tasks/dialogs/task";

const TodayContext = () => {
  const today = useToday();

  return (
    <time
      dateTime={format(today, "yyyy-MM-dd")}
      title={format(today, "PPPP")}
    >
      {format(today, "EEEE, MMMM d")}
    </time>
  );
};

export const Tasks = () => {
  const manager = useTaskManager();

  const tasksState = useUIStateStore((state) => state.tasksState);
  const setTasksState = useUIStateStore((state) => state.setTasksState);

  const isOpen = tasksState.sidebarOpen;
  const setIsOpen = (open: boolean) => setTasksState({ sidebarOpen: open });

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

  const activeProjectName =
    manager.activeProjectId === "inbox"
      ? manager.inboxName
      : (projectNames.get(manager.activeProjectId) ?? manager.inboxName);

  let pageTitle: ReactNode;
  if (manager.filter === "today") {
    pageTitle = (
      <span>
        Today · <TodayContext />
      </span>
    );
  } else if (manager.filter === "week") {
    pageTitle = "This week";
  } else if (manager.filter === "blocked") {
    pageTitle = "Blocked";
  } else if (manager.filter === "nodate") {
    pageTitle = "No date";
  } else if (manager.activeProjectId === "all") {
    pageTitle = "All tasks";
  } else {
    pageTitle = activeProjectName;
  }

  return (
    <>
      <PageFrame
        title={pageTitle}
        flush={
          manager.currentView === "board" || manager.currentView === "calendar"
        }
        sidebarOpen={isOpen}
        onSidebarOpenChange={setIsOpen}
        sidebar={
          <TasksSidebarContent
            query={manager.query}
            setQuery={manager.setQuery}
            onCreateTask={openCreate}
          />
        }
        inspector={
          manager.currentView === "calendar" ? (
            <CalendarRail
              tasks={manager.tasks}
              allTasks={manager.allTasks}
              projects={manager.projects}
              showProject={showProject}
              onTaskClick={manager.handleEditTask}
              onDeleteTask={manager.deleteTask}
              onDayClick={manager.handleCreateTaskForDay}
            />
          ) : undefined
        }
      >
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col",
            manager.currentView !== "board" &&
              manager.currentView !== "calendar" &&
              "p-2",
          )}
        >
          {manager.currentView === "stream" ? (
            <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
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
            <div className="flex min-h-0 flex-1 flex-col">
              {manager.currentView === "board" ? (
                <TaskBoard
                  tasks={manager.tasks}
                  onEdit={manager.handleEditTask}
                  onCreate={openCreate}
                />
              ) : (
                <CalendarView tasks={manager.tasks} />
              )}
            </div>
          )}
        </div>
      </PageFrame>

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
    </>
  );
};

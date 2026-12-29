import { useEffect, useMemo, useState, type ReactNode } from "react";
import { format } from "date-fns";
import { PanelRight, PanelRightOpen } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useTaskManager } from "@/hooks/use-task-manager";
import { useToday } from "@/hooks/use-today";
import { useMediaQuery } from "@/hooks/use-media-query";
import { shortcutKeys } from "@/lib/shortcuts";
import { TasksSidebarContent } from "@/components/tasks/sidebar/content";
import { PageFrame, TopBarActionButton } from "@/layout/frame";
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

const DESKTOP_QUERY = "(min-width: 1024px)";

export const Tasks = () => {
  const manager = useTaskManager();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const tasksState = useUIStateStore((state) => state.tasksState);
  const setTasksState = useUIStateStore((state) => state.setTasksState);
  const [compactRailOpen, setCompactRailOpen] = useState(false);

  const isOpen = tasksState.sidebarOpen;
  const setIsOpen = (open: boolean) => setTasksState({ sidebarOpen: open });

  const isCalendar = manager.currentView === "calendar";
  const calendarRailOpen = isCalendar && tasksState.calendarRailOpen;
  const calendarRailVisible =
    calendarRailOpen && (isDesktop || compactRailOpen);

  const setCalendarRailOpen = (open: boolean) => {
    setTasksState({ calendarRailOpen: open });
    if (isDesktop) return;
    setCompactRailOpen(open);
  };

  const toggleCalendarRail = () => {
    if (!isCalendar) return;
    setCalendarRailOpen(!calendarRailVisible);
  };

  useEffect(() => {
    if (isDesktop || !calendarRailVisible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      setTasksState({ calendarRailOpen: false });
      setCompactRailOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDesktop, calendarRailVisible, setTasksState]);

  const openCreate = () => manager.setIsCreateDialogOpen(true);

  // The page's own binding: opens the dialog without going through a URL, so
  // it never drops `?view=board`. The global shortcut still lands here too.
  useHotkey(shortcutKeys("newItem"), openCreate);
  useHotkey(shortcutKeys("rail"), toggleCalendarRail, { ignoreInputs: false });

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
        actions={
          isCalendar ? (
            <TopBarActionButton
              label={
                calendarRailVisible
                  ? "Collapse calendar rail"
                  : "Open calendar rail"
              }
              icon={calendarRailVisible ? PanelRight : PanelRightOpen}
              active={calendarRailVisible}
              shortcut="rail"
              onClick={toggleCalendarRail}
            />
          ) : undefined
        }
      >
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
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
          {isCalendar ? (
            <CalendarRail
              tasks={manager.tasks}
              allTasks={manager.allTasks}
              projects={manager.projects}
              showProject={showProject}
              open={calendarRailVisible}
              onOpenChange={setCalendarRailOpen}
              onTaskClick={manager.handleEditTask}
              onDeleteTask={manager.deleteTask}
              onDayClick={manager.handleCreateTaskForDay}
            />
          ) : null}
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

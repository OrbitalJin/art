import { useState } from "react";
import {
  CalendarDays,
  CircleDashed,
  Folder,
  Inbox,
  Layers,
  ListFilter,
  LockKeyhole,
  Plus,
  Sun,
} from "lucide-react";
import {
  SidebarHead,
  SidebarSearch,
  SidebarSection,
  sidebarFooterClassName,
} from "@/components/ui/sidebar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useTaskCounts } from "@/hooks/use-task-counts";
import { useTasksView } from "@/hooks/use-tasks-view";
import type { Project, TaskFilter } from "@/lib/store/tasks/types";
import { cn } from "@/lib/utils";
import { ProjectFormDialog } from "../dialogs/project";
import { TaskCalendarNav } from "./calendar-nav";
import { TaskViewMenu } from "./mode-switch";
import { TaskRow } from "./rows";

interface Props {
  query: string;
  setQuery: (query: string) => void;
  onCreateTask: () => void;
}

const VIEWS: Array<{
  id: Exclude<TaskFilter, "none">;
  label: string;
  icon: typeof Sun;
}> = [
  { id: "today", label: "Today", icon: Sun },
  { id: "week", label: "This week", icon: CalendarDays },
  { id: "blocked", label: "Blocked", icon: LockKeyhole },
  { id: "nodate", label: "No date", icon: CircleDashed },
];

/**
 * The page's sidebar: the active view in the head, then search, projects and
 * views in the same rows and sections as the session list.
 */
export const TasksSidebarContent: React.FC<Props> = ({
  query,
  setQuery,
  onCreateTask,
}) => {
  const projects = useTasksStore((state) => state.projects);
  const inboxName = useTasksStore((state) => state.inboxName);
  const activeProjectId = useTasksStore((state) => state.activeProjectId);
  const { view: currentView } = useTasksView();
  const filter = useUIStateStore((state) => state.tasksState.filter);
  const setTasksState = useUIStateStore((state) => state.setTasksState);
  const setActiveProject = useTasksStore((state) => state.setActiveProject);
  const createProject = useTasksStore((state) => state.createProject);
  const updateProject = useTasksStore((state) => state.updateProject);
  const deleteProject = useTasksStore((state) => state.deleteProject);

  const counts = useTaskCounts();

  const [projectsOpen, setProjectsOpen] = useState(true);
  const [viewsOpen, setViewsOpen] = useState(true);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  const selectScope = (id: string | "inbox" | "all") => {
    setTasksState({ filter: "none" });
    setActiveProject(id);
  };

  const selectView = (id: Exclude<TaskFilter, "none">) => {
    setActiveProject("all");
    setTasksState({ filter: id });
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <SidebarHead label="Tasks" title={<TaskViewMenu />} />

      <SidebarSearch
        value={query}
        onChange={setQuery}
        placeholder="Find a task"
        onAdd={onCreateTask}
        addLabel="New task"
        addShortcut="newItem"
      />

      {currentView === "calendar" ? <TaskCalendarNav /> : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-2 px-2 pt-2 pb-2">
          <TaskRow
            label="All tasks"
            count={counts.all}
            active={activeProjectId === "all" && filter === "none"}
            onSelect={() => selectScope("all")}
            marker={
              <Layers
                strokeWidth={1.75}
                className="size-3 text-content-secondary"
              />
            }
          />

          <TaskRow
            label={inboxName}
            count={counts.inbox}
            active={activeProjectId === "inbox" && filter === "none"}
            onSelect={() => selectScope("inbox")}
            marker={
              <Inbox
                strokeWidth={1.75}
                className="size-3 text-content-secondary"
              />
            }
          />
        </div>

        <SidebarSection
          title="Projects"
          count={projects.length}
          open={projectsOpen}
          setOpen={setProjectsOpen}
          icon={Folder}
        >
          {projects.map((project) => (
            <TaskRow
              key={project.id}
              label={project.name}
              count={counts.byProject.get(project.id) ?? 0}
              active={activeProjectId === project.id && filter === "none"}
              onSelect={() => selectScope(project.id)}
              onRename={() => setEditingProject(project)}
              onDelete={() => setDeletingProject(project)}
              marker={
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full bg-current",
                    project.color,
                  )}
                />
              }
            />
          ))}

          <ProjectFormDialog
            mode="create"
            onSubmit={createProject}
            trigger={
              <button
                type="button"
                className={cn(
                  "flex h-8 w-full items-center gap-2 rounded-md px-2",
                  "text-xs text-content-secondary outline-none transition-colors",
                  "hover:bg-accent hover:text-accent-foreground",
                  "focus-visible:ring-2 focus-visible:ring-ring/50",
                )}
              >
                <span className="flex size-4 items-center justify-center">
                  <Plus strokeWidth={1.75} className="size-3" />
                </span>
                New project
              </button>
            }
          />
        </SidebarSection>

        <SidebarSection
          title="Views"
          count={VIEWS.length}
          open={viewsOpen}
          setOpen={setViewsOpen}
          icon={ListFilter}
        >
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <TaskRow
              key={id}
              label={label}
              count={counts.views[id]}
              active={filter === id}
              onSelect={() => selectView(id)}
              marker={
                <Icon
                  strokeWidth={1.75}
                  className="size-3 text-content-secondary"
                />
              }
            />
          ))}
        </SidebarSection>
      </div>

      <div className={sidebarFooterClassName}>
        <span className="flex size-4 shrink-0 items-center justify-center">
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-amber-500 ring-[3px] ring-amber-500/15"
          />
        </span>
        {counts.due} due · {counts.blocked} blocked
      </div>

      {editingProject ? (
        <ProjectFormDialog
          mode="edit"
          project={editingProject}
          open={Boolean(editingProject)}
          onOpenChange={(open) => {
            if (!open) setEditingProject(null);
          }}
          onSubmit={updateProject}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deletingProject)}
        onOpenChange={(open) => {
          if (!open) setDeletingProject(null);
        }}
        title="Delete this project?"
        description={`“${deletingProject?.name}” and its tasks will be permanently deleted. This can't be undone.`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deletingProject) deleteProject(deletingProject.id);
          setDeletingProject(null);
        }}
      />
    </div>
  );
};

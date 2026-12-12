import { useState } from "react";
import {
  CalendarDays,
  CircleDashed,
  Folder,
  Inbox,
  Layers,
  LockKeyhole,
  Plus,
  Sun,
} from "lucide-react";
import {
  SidebarHead,
  SidebarSearch,
  SidebarSection,
} from "@/components/ui/sidebar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { useTaskCounts } from "@/hooks/use-task-counts";
import type { Project, TaskFilter } from "@/lib/store/tasks/types";
import { cn } from "@/lib/utils";
import { ProjectFormDialog } from "../dialogs/project";
import { TaskCalendarNav } from "./calendar-nav";
import { TaskViewMenu } from "./mode-switch";
import { TaskRow } from "./rows";

interface Props {
  onClose?: () => void;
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
  onClose,
  query,
  setQuery,
  onCreateTask,
}) => {
  const projects = useTasksStore((state) => state.projects);
  const inboxName = useTasksStore((state) => state.inboxName);
  const activeProjectId = useTasksStore((state) => state.activeProjectId);
  const currentView = useTasksStore((state) => state.currentView);
  const filter = useTasksStore((state) => state.filter);
  const setActiveProject = useTasksStore((state) => state.setActiveProject);
  const setFilter = useTasksStore((state) => state.setFilter);
  const createProject = useTasksStore((state) => state.createProject);
  const updateProject = useTasksStore((state) => state.updateProject);
  const deleteProject = useTasksStore((state) => state.deleteProject);

  const counts = useTaskCounts();

  const [projectsOpen, setProjectsOpen] = useState(true);
  const [viewsOpen, setViewsOpen] = useState(true);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  const selectScope = (id: string | "inbox" | "all") => {
    setFilter("none");
    setActiveProject(id);
  };

  const selectView = (id: Exclude<TaskFilter, "none">) => {
    setActiveProject("all");
    setFilter(id);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl">
      <SidebarHead label="Tasks" title={<TaskViewMenu />} onClose={onClose} />

      <div className="px-2 pb-1.5 pt-1.5">
        <SidebarSearch
          value={query}
          onChange={setQuery}
          placeholder="Find a task"
          onAdd={onCreateTask}
          addLabel="New task"
        />
      </div>

      {currentView === "calendar" ? (
        <div className="border-t border-border/70 pt-1">
          <TaskCalendarNav />
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        <SidebarSection
          title="Projects"
          count={projects.length}
          open={projectsOpen}
          setOpen={setProjectsOpen}
          icon={Folder}
        >
          <TaskRow
            label="All tasks"
            count={counts.all}
            active={activeProjectId === "all" && filter === "none"}
            onSelect={() => selectScope("all")}
            marker={
              <Layers
                strokeWidth={1.75}
                className="size-3 text-muted-foreground/70"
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
                className="size-3 text-muted-foreground/70"
              />
            }
          />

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
                  "flex h-7 w-full items-center gap-2 rounded-[5px] px-1.5",
                  "text-[11px] text-muted-foreground/60 outline-none",
                  "transition-colors hover:text-foreground",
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
                  className="size-3 text-muted-foreground/70"
                />
              }
            />
          ))}
        </SidebarSection>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-border/70 px-3 py-[7px] text-[9.5px] text-muted-foreground/60">
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-amber-500 ring-[3px] ring-amber-500/15"
        />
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

      <AlertDialog
        open={Boolean(deletingProject)}
        onOpenChange={(open) => {
          if (!open) setDeletingProject(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deletingProject?.name}” and its tasks will be permanently
              deleted. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deletingProject) deleteProject(deletingProject.id);
                setDeletingProject(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

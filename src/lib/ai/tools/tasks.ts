import { tool, type ToolSet } from "ai";
import { z } from "zod";
import {
  ensureTasksReady,
  useTasksStore,
} from "@/lib/store/use-tasks-store";
import {
  COLUMNS,
  TASK_DESCRIPTION_MAX,
  TASK_TITLE_MAX,
  type Task,
} from "@/lib/store/tasks/types";
import {
  getUnmetDependencies,
  hasUnmetDependencies,
} from "@/lib/tasks/dependency-utils";
import {
  isDueThisWeek,
  isDueToday,
  isOverdue,
  matchesQuery,
} from "@/lib/tasks/filters";
import { writeTool } from "./define";

export const LIST_TASKS_TOOL_NAME = "list_tasks";
export const GET_TASK_TOOL_NAME = "get_task";
export const CREATE_TASKS_TOOL_NAME = "create_tasks";
export const UPDATE_TASK_TOOL_NAME = "update_task";
export const DELETE_TASKS_TOOL_NAME = "delete_tasks";

const urgencySchema = z.enum(["low", "medium", "high"]);
const energySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/* Resolution */

type TaskResolution = { task: Task } | { error: string };
type ProjectResolution = { projectId?: string } | { error: string };

const normalize = (value: string): string => value.trim().toLowerCase();

const projectNameOf = (projectId?: string): string | null => {
  if (!projectId) return null;
  const project = useTasksStore
    .getState()
    .projects.find((entry) => entry.id === projectId);
  return project?.name ?? null;
};

const resolveTask = (reference: string): TaskResolution => {
  const tasks = useTasksStore.getState().tasks;

  const byId = tasks.find((task) => task.id === reference);
  if (byId) return { task: byId };

  const needle = normalize(reference);
  const matches = tasks.filter((task) => normalize(task.title) === needle);

  if (matches.length === 1) return { task: matches[0] };
  if (matches.length > 1) {
    return {
      error: `Several tasks are titled “${reference}”. Use a task id instead.`,
    };
  }

  return { error: `No task matches “${reference}”.` };
};

const resolveProject = (project: string | null | undefined): ProjectResolution => {
  const value = project?.trim();
  if (!value || normalize(value) === "inbox") return {};

  const state = useTasksStore.getState();
  const byId = state.projects.find((entry) => entry.id === value);
  if (byId) return { projectId: byId.id };

  const needle = normalize(value);
  const matches = state.projects.filter(
    (entry) => normalize(entry.name) === needle,
  );

  if (matches.length === 1) return { projectId: matches[0].id };
  if (matches.length > 1) {
    return {
      error: `Several projects are named “${project}”. Use a project id instead.`,
    };
  }

  const names = state.projects.map((entry) => entry.name).join(", ");
  return {
    error: `No project named “${project}”.${
      names ? ` Projects: ${names}.` : ""
    } Use “inbox” for no project.`,
  };
};

/* Dates */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Store due dates as a local-midnight ISO string so the calendar day holds. */
const parseDue = (value: string): string | null => {
  if (DATE_ONLY.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** A due date as the user's local calendar day. */
const dueDay = (due?: string): string | null => {
  if (!due) return null;

  const date = new Date(due);
  if (Number.isNaN(date.getTime())) return null;

  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/* Rows */

export const taskRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(COLUMNS),
  project: z.string().nullable(),
  due: z.string().nullable().describe("Due date as YYYY-MM-DD, or null."),
  urgency: urgencySchema.nullable(),
  energy: z.number().nullable(),
  blocked: z.boolean(),
});

export type TaskRow = z.infer<typeof taskRowSchema>;

const toRow = (task: Task, allTasks: Task[]): TaskRow => ({
  id: task.id,
  title: task.title,
  status: task.status,
  project: projectNameOf(task.projectId),
  due: dueDay(task.due),
  urgency: task.urgency ?? null,
  energy: task.energy ?? null,
  blocked:
    task.status !== "completed" && hasUnmetDependencies(task, allTasks),
});

/* list_tasks */

const listTasksInputSchema = z.object({
  status: z
    .enum(COLUMNS)
    .optional()
    .describe(
      'Only tasks in this column. `inProgress` is camelCase. When set, completed tasks are included if they match.',
    ),
  project: z
    .string()
    .optional()
    .describe(
      'Project name or id, or "inbox" for tasks with no project. Omit to list every project.',
    ),
  due: z
    .enum(["today", "week", "overdue", "none"])
    .optional()
    .describe(
      "Due-date window. `today` and `week` also include overdue tasks, like the app's views.",
    ),
  query: z
    .string()
    .optional()
    .describe("Case-insensitive match on title and description."),
  includeCompleted: z
    .boolean()
    .optional()
    .describe("Include completed tasks. Defaults to false."),
  limit: z
    .number()
    .int()
    .positive()
    .max(200)
    .optional()
    .describe("Maximum rows to return. Defaults to 50."),
});

const listTasksOutputSchema = z.object({
  tasks: z.array(taskRowSchema),
  counts: z.object({
    total: z.number(),
    open: z.number(),
    completed: z.number(),
    dueToday: z.number(),
    overdue: z.number(),
    blocked: z.number(),
  }),
  projects: z.array(
    z.object({ id: z.string(), name: z.string(), open: z.number() }),
  ),
  truncated: z.boolean(),
  error: z.string().optional(),
});

export type ListTasksInput = z.infer<typeof listTasksInputSchema>;
export type ListTasksOutput = z.infer<typeof listTasksOutputSchema>;

/* get_task */

const getTaskInputSchema = z.object({
  task: z.string().min(1).describe("Task id or exact title."),
});

const getTaskOutputSchema = z.object({
  found: z.boolean(),
  task: taskRowSchema
    .extend({
      description: z.string().nullable(),
      dependencies: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          status: z.enum(COLUMNS),
        }),
      ),
      completedAt: z.number().nullable(),
    })
    .optional(),
  error: z.string().optional(),
});

export type GetTaskInput = z.infer<typeof getTaskInputSchema>;
export type GetTaskOutput = z.infer<typeof getTaskOutputSchema>;

/* create_tasks */

const createTaskInputSchema = z.object({
  title: z.string().trim().min(1).max(TASK_TITLE_MAX),
  description: z
    .string()
    .trim()
    .max(TASK_DESCRIPTION_MAX)
    .optional()
    .describe("Markdown-free plain text. Omit when the title says it all."),
  status: z
    .enum(COLUMNS)
    .optional()
    .describe('Column to start in. Defaults to "backlog".'),
  urgency: urgencySchema
    .optional()
    .describe("How urgent the task is. This is the priority field."),
  energy: energySchema
    .optional()
    .describe("Focus energy needed, 1 (low) to 5 (high)."),
  due: z
    .string()
    .optional()
    .describe(
      "Due date as `YYYY-MM-DD`, or a full ISO timestamp. Prefer the bare date so it lands on the right calendar day.",
    ),
  project: z
    .string()
    .optional()
    .describe('Project name or id, or "inbox". Defaults to the inbox.'),
  dependsOn: z
    .array(z.string())
    .max(20)
    .optional()
    .describe("Tasks that must be completed first, by id or exact title."),
});

const createTasksInputSchema = z.object({
  tasks: z
    .array(createTaskInputSchema)
    .min(1)
    .max(20)
    .describe("Tasks to create, in order."),
});

const createTasksOutputSchema = z.object({
  created: z.array(taskRowSchema),
  error: z.string().optional(),
});

export type CreateTasksInput = z.infer<typeof createTasksInputSchema>;
export type CreateTasksOutput = z.infer<typeof createTasksOutputSchema>;

/* update_task */

const updateTaskInputSchema = z.object({
  task: z.string().min(1).describe("Task id or exact title."),
  title: z.string().trim().min(1).max(TASK_TITLE_MAX).optional(),
  description: z
    .string()
    .trim()
    .max(TASK_DESCRIPTION_MAX)
    .nullable()
    .optional()
    .describe("New description. Pass null to clear it."),
  status: z
    .enum(COLUMNS)
    .optional()
    .describe(
      "New column. Completing a task with open dependencies is refused.",
    ),
  urgency: urgencySchema
    .nullable()
    .optional()
    .describe("New urgency (priority). Pass null to clear it."),
  energy: energySchema.nullable().optional().describe("New energy, 1 to 5."),
  due: z
    .string()
    .min(1)
    .nullable()
    .optional()
    .describe("New due date as `YYYY-MM-DD`. Pass null to clear it."),
  project: z
    .string()
    .min(1)
    .nullable()
    .optional()
    .describe(
      'Project name or id, "inbox", or null to move the task to the inbox.',
    ),
  dependsOn: z
    .array(z.string())
    .max(20)
    .nullable()
    .optional()
    .describe(
      "Replaces the dependency list. Pass an empty array or null to clear it.",
    ),
});

const updateTaskOutputSchema = z.object({
  ok: z.boolean(),
  task: taskRowSchema.optional(),
  blockedBy: z.array(z.string()).optional(),
  error: z.string().optional(),
});

export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>;
export type UpdateTaskOutput = z.infer<typeof updateTaskOutputSchema>;

/* delete_tasks */

const deleteTasksInputSchema = z.object({
  tasks: z
    .array(z.string().min(1))
    .min(1)
    .max(20)
    .describe("Task ids or exact titles to delete."),
});

const deleteTasksOutputSchema = z.object({
  deleted: z.array(z.string()).describe("Titles of the deleted tasks."),
  notFound: z.array(z.string()).describe("References that matched no task."),
  error: z.string().optional(),
});

export type DeleteTasksInput = z.infer<typeof deleteTasksInputSchema>;
export type DeleteTasksOutput = z.infer<typeof deleteTasksOutputSchema>;

/* Helpers */

/** True when following `dependencyId`'s dependencies reaches `taskId`. */
const wouldCycle = (
  taskId: string,
  dependencyId: string,
  tasks: Task[],
): boolean => {
  const seen = new Set<string>();
  const stack = [dependencyId];

  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === taskId) return true;
    if (seen.has(id)) continue;

    seen.add(id);
    const task = tasks.find((entry) => entry.id === id);
    stack.push(...(task?.dependencies ?? []));
  }

  return false;
};

const resolveDependencies = (
  references: string[],
  taskId: string | null,
): { ids?: string[] } | { error: string } => {
  const allTasks = useTasksStore.getState().tasks;
  const ids: string[] = [];

  for (const reference of references) {
    const resolved = resolveTask(reference);
    if ("error" in resolved) return { error: resolved.error };

    const dependency = resolved.task;
    if (dependency.id === taskId) {
      return { error: "A task cannot depend on itself." };
    }
    if (taskId && wouldCycle(taskId, dependency.id, allTasks)) {
      return {
        error: `Depending on “${dependency.title}” would create a dependency cycle.`,
      };
    }
    if (!ids.includes(dependency.id)) ids.push(dependency.id);
  }

  return { ids };
};

export const taskToolSchemas = {
  [LIST_TASKS_TOOL_NAME]: {
    input: listTasksInputSchema,
    output: listTasksOutputSchema,
  },
  [GET_TASK_TOOL_NAME]: {
    input: getTaskInputSchema,
    output: getTaskOutputSchema,
  },
  [CREATE_TASKS_TOOL_NAME]: {
    input: createTasksInputSchema,
    output: createTasksOutputSchema,
  },
  [UPDATE_TASK_TOOL_NAME]: {
    input: updateTaskInputSchema,
    output: updateTaskOutputSchema,
  },
  [DELETE_TASKS_TOOL_NAME]: {
    input: deleteTasksInputSchema,
    output: deleteTasksOutputSchema,
  },
} as const;

export const tasksTools = (): ToolSet => ({
  [LIST_TASKS_TOOL_NAME]: tool({
    title: "List tasks",
    description:
      "List the user's tasks, optionally filtered by column, project, due " +
      "window, or text. Call this before editing tasks so you work from real " +
      "ids and titles. Open tasks come first, ordered by due date. The " +
      "returned `counts` describe the whole board and the `projects` list " +
      "gives per-project open counts, so you can answer workload questions.",
    inputSchema: listTasksInputSchema,
    outputSchema: listTasksOutputSchema,
    execute: async ({
      status,
      project,
      due,
      query,
      includeCompleted,
      limit = 50,
    }): Promise<ListTasksOutput> => {
      await ensureTasksReady();
      const state = useTasksStore.getState();
      const allTasks = state.tasks;

      const emptyCounts = {
        total: 0,
        open: 0,
        completed: 0,
        dueToday: 0,
        overdue: 0,
        blocked: 0,
      };

      let projectId: string | undefined;

      if (project !== undefined) {
        const resolved = resolveProject(project);
        if ("error" in resolved) {
          return {
            tasks: [],
            counts: emptyCounts,
            projects: [],
            truncated: false,
            error: resolved.error,
          };
        }
        projectId = resolved.projectId;
      }

      let filtered = allTasks;

      if (project !== undefined) {
        filtered = filtered.filter((task) => task.projectId === projectId);
      }
      if (status) {
        filtered = filtered.filter((task) => task.status === status);
      } else if (!includeCompleted) {
        filtered = filtered.filter((task) => task.status !== "completed");
      }
      if (due) {
        filtered = filtered.filter((task) => {
          if (due === "today") return isDueToday(task) || isOverdue(task);
          if (due === "week") return isDueThisWeek(task) || isOverdue(task);
          if (due === "overdue") return isOverdue(task);
          return !task.due;
        });
      }
      if (query?.trim()) {
        filtered = filtered.filter((task) => matchesQuery(task, query));
      }

      const counts = {
        total: allTasks.length,
        open: allTasks.filter((task) => task.status !== "completed").length,
        completed: allTasks.filter((task) => task.status === "completed")
          .length,
        dueToday: allTasks.filter(
          (task) => task.status !== "completed" && isDueToday(task),
        ).length,
        overdue: allTasks.filter(
          (task) => task.status !== "completed" && isOverdue(task),
        ).length,
        blocked: allTasks.filter(
          (task) =>
            task.status !== "completed" &&
            hasUnmetDependencies(task, allTasks),
        ).length,
      };

      const sorted = [...filtered].sort((a, b) => {
        const doneA = a.status === "completed" ? 1 : 0;
        const doneB = b.status === "completed" ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;

        const dueA = a.due ? new Date(a.due).getTime() : Infinity;
        const dueB = b.due ? new Date(b.due).getTime() : Infinity;
        if (dueA !== dueB) return dueA - dueB;

        return a.position - b.position;
      });

      const rows = sorted.slice(0, limit).map((task) => toRow(task, allTasks));

      const projects = state.projects
        .map((entry) => ({
          id: entry.id,
          name: entry.name,
          open: allTasks.filter(
            (task) =>
              task.projectId === entry.id && task.status !== "completed",
          ).length,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

      return {
        tasks: rows,
        counts,
        projects,
        truncated: sorted.length > rows.length,
      };
    },
  }),

  [GET_TASK_TOOL_NAME]: tool({
    title: "Read task",
    description:
      "Read one task in full, including its description, dependencies, and " +
      "completion time. Use it when a task's details matter, not just its " +
      "title and status.",
    inputSchema: getTaskInputSchema,
    outputSchema: getTaskOutputSchema,
    execute: async ({ task: reference }): Promise<GetTaskOutput> => {
      await ensureTasksReady();
      const resolved = resolveTask(reference);
      if ("error" in resolved) {
        return { found: false, error: resolved.error };
      }

      const allTasks = useTasksStore.getState().tasks;
      const task = resolved.task;
      const row = toRow(task, allTasks);

      return {
        found: true,
        task: {
          ...row,
          description: task.description ?? null,
          dependencies: (task.dependencies ?? []).flatMap((id) => {
            const dependency = allTasks.find((entry) => entry.id === id);
            return dependency
              ? [
                  {
                    id: dependency.id,
                    title: dependency.title,
                    status: dependency.status,
                  },
                ]
              : [];
          }),
          completedAt: task.completedAt ?? null,
        },
      };
    },
  }),

  [CREATE_TASKS_TOOL_NAME]: writeTool({
    title: "Create tasks",
    description:
      "Create one or more tasks on the user's board. Use this for any request " +
      "to add, capture, or break work into tasks. References in `project` and " +
      "`dependsOn` accept names/titles as well as ids. Titles are the " +
      "user-facing name, so keep them short and concrete. The call is " +
      "all-or-nothing: if any reference is wrong, nothing is created.",
    inputSchema: createTasksInputSchema,
    outputSchema: createTasksOutputSchema,
    execute: async ({ tasks }): Promise<CreateTasksOutput> => {
      await ensureTasksReady();

      const prepared: Omit<
        Task,
        "id" | "createdAt" | "updatedAt" | "position"
      >[] = [];

      for (const input of tasks) {
        const project = resolveProject(input.project);
        if ("error" in project) {
          return { created: [], error: project.error };
        }

        let due: string | undefined;
        if (input.due !== undefined) {
          const parsed = parseDue(input.due);
          if (!parsed) {
            return {
              created: [],
              error: `Could not read the due date “${input.due}”. Use YYYY-MM-DD.`,
            };
          }
          due = parsed;
        }

        let dependencies: string[] | undefined;
        if (input.dependsOn?.length) {
          const resolved = resolveDependencies(input.dependsOn, null);
          if ("error" in resolved) return { created: [], error: resolved.error };
          dependencies = resolved.ids;
        }

        prepared.push({
          title: input.title,
          description: input.description?.trim() || undefined,
          status: input.status ?? "backlog",
          urgency: input.urgency,
          energy: input.energy,
          due,
          projectId: project.projectId,
          dependencies,
        });
      }

      const store = useTasksStore.getState();
      const ids = prepared.map((fields) =>
        store.createTask(fields, { silent: true }),
      );

      const latest = useTasksStore.getState();
      const created = ids.flatMap((id) => {
        const task = latest.tasks.find((entry) => entry.id === id);
        return task ? [toRow(task, latest.tasks)] : [];
      });

      return { created };
    },
  }),

  [UPDATE_TASK_TOOL_NAME]: writeTool({
    title: "Update task",
    description:
      "Edit one task: rename it, change its description, urgency, energy, due " +
      "date, project, dependencies, or column. Completing a task whose " +
      "dependencies are still open is refused. Only the fields you send " +
      "change; send null to clear description, due, project, urgency, energy, " +
      "or dependencies.",
    inputSchema: updateTaskInputSchema,
    outputSchema: updateTaskOutputSchema,
    execute: async (input): Promise<UpdateTaskOutput> => {
      await ensureTasksReady();

      const resolved = resolveTask(input.task);
      if ("error" in resolved) {
        return { ok: false, error: resolved.error };
      }

      const task = resolved.task;
      const allTasks = useTasksStore.getState().tasks;
      const updates: Partial<Task> = {};
      const has = (key: keyof UpdateTaskInput): boolean =>
        Object.prototype.hasOwnProperty.call(input, key);

      if (input.title !== undefined) updates.title = input.title;

      if (has("description")) {
        updates.description = input.description?.trim() || undefined;
      }
      if (input.urgency !== undefined) {
        updates.urgency = input.urgency ?? undefined;
      }
      if (input.energy !== undefined) {
        updates.energy = input.energy ?? undefined;
      }

      if (has("due")) {
        if (typeof input.due === "string") {
          const parsed = parseDue(input.due);
          if (!parsed) {
            return {
              ok: false,
              error: `Could not read the due date “${input.due}”. Use YYYY-MM-DD.`,
            };
          }
          updates.due = parsed;
        } else {
          updates.due = undefined;
        }
      }

      if (has("project")) {
        if (input.project === null) {
          updates.projectId = undefined;
        } else {
          const project = resolveProject(input.project);
          if ("error" in project) return { ok: false, error: project.error };
          updates.projectId = project.projectId;
        }
      }

      if (has("dependsOn")) {
        if (input.dependsOn?.length) {
          const resolvedDependencies = resolveDependencies(
            input.dependsOn,
            task.id,
          );
          if ("error" in resolvedDependencies) {
            return { ok: false, error: resolvedDependencies.error };
          }
          updates.dependencies = resolvedDependencies.ids;
        } else {
          updates.dependencies = undefined;
        }
      }

      const status = input.status;
      if (status === "completed" && task.status !== "completed") {
        const effective: Task = {
          ...task,
          dependencies: has("dependsOn")
            ? updates.dependencies
            : task.dependencies,
        };
        const unmet = getUnmetDependencies(effective, allTasks);

        if (unmet.length > 0) {
          return {
            ok: false,
            blockedBy: unmet.map((dependency) => dependency.title),
            error: `“${task.title}” is blocked by ${unmet
              .map((dependency) => `“${dependency.title}”`)
              .join(", ")}. Finish or drop those dependencies first.`,
          };
        }
      }

      const store = useTasksStore.getState();
      if (Object.keys(updates).length > 0) {
        store.updateTask(task.id, updates, { silent: true });
      }
      if (status && status !== task.status) {
        store.moveTask(task.id, status);
      }

      const latest = useTasksStore.getState();
      const updated = latest.tasks.find((entry) => entry.id === task.id);

      return {
        ok: true,
        task: updated ? toRow(updated, latest.tasks) : undefined,
      };
    },
  }),

  [DELETE_TASKS_TOOL_NAME]: writeTool({
    title: "Delete tasks",
    description:
      "Delete one or more tasks permanently. Prefer completing a task over " +
      "deleting it when the work was actually done. Accepts ids or exact " +
      "titles; references that match nothing are reported, not fatal.",
    inputSchema: deleteTasksInputSchema,
    outputSchema: deleteTasksOutputSchema,
    execute: async ({ tasks }): Promise<DeleteTasksOutput> => {
      await ensureTasksReady();

      const deleted: string[] = [];
      const notFound: string[] = [];
      const seen = new Set<string>();

      for (const reference of tasks) {
        const resolved = resolveTask(reference);
        if ("error" in resolved) {
          notFound.push(reference);
          continue;
        }
        if (seen.has(resolved.task.id)) continue;

        seen.add(resolved.task.id);
        deleted.push(resolved.task.title);
        useTasksStore.getState().deleteTask(resolved.task.id, { silent: true });
      }

      return { deleted, notFound };
    },
  }),
});

export type TaskToolName = keyof ReturnType<typeof tasksTools>;

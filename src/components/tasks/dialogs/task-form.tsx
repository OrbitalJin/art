import { zodResolver } from "@hookform/resolvers/zod";
import {
  Controller,
  useForm,
  type Control,
  type FieldValues,
} from "react-hook-form";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";

import { TaskTextField } from "./task-text-field";
import { TaskProjectSelector } from "./task-project-selector";
import { TaskUrgencySelector } from "./task-urgency-selector";
import { TaskDueDatePicker } from "./task-due-date-picker";
import { TaskEnergySelector } from "./task-energy-selector";
import { TaskDependenciesPopover } from "./task-dependencies-popover";
import { taskFormSchema, type TaskFormValues } from "./task-form-values";

interface TaskFormProps {
  initialValues: TaskFormValues;
  submitLabel: string;
  requireDue?: boolean;
  currentTaskId?: string;
  onSubmit: (values: TaskFormValues) => void;
  onCancel: () => void;
}

const GridCell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-w-0">{children}</div>
);

/** A form field wired to react-hook-form, with its inline error. */
const ControlledField = <TName extends keyof TaskFormValues>({
  name,
  control,
  children,
}: {
  name: TName;
  control: Control<TaskFormValues>;
  children: (field: FieldValues, invalid: boolean) => React.ReactNode;
}) => (
  <Controller
    name={name}
    control={control}
    render={({ field, fieldState }) => (
      <Field data-invalid={fieldState.invalid}>
        {children(field, fieldState.invalid)}
        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
      </Field>
    )}
  />
);

export const TaskForm: React.FC<TaskFormProps> = ({
  initialValues,
  submitLabel,
  requireDue,
  currentTaskId,
  onSubmit,
  onCancel,
}) => {
  const projects = useTasksStore((state) => state.projects);
  const inboxName = useTasksStore((state) => state.inboxName);
  const tasks = useTasksStore((state) => state.tasks);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: initialValues,
  });

  const handleSubmit = form.handleSubmit(onSubmit);
  const isTitleEmpty = !form.watch("title").trim();

  const toggleDependency = (taskId: string) => {
    const current = form.getValues("dependencies");
    form.setValue(
      "dependencies",
      current.includes(taskId)
        ? current.filter((id) => id !== taskId)
        : [...current, taskId],
    );
  };

  return (
    <form
      id="task-form"
      onSubmit={handleSubmit}
      className="min-w-0 space-y-6 p-6"
    >
      <FieldGroup>
        <ControlledField name="title" control={form.control}>
          {(field, invalid) => (
            <TaskTextField
              label="Title"
              value={field.value}
              onChange={field.onChange}
              placeholder="What needs to be done?"
              aria-invalid={invalid}
              autoFocus
            />
          )}
        </ControlledField>

        <ControlledField name="description" control={form.control}>
          {(field, invalid) => (
            <TaskTextField
              label="Description"
              value={field.value ?? ""}
              onChange={field.onChange}
              placeholder="Add details, notes, or subtasks..."
              aria-invalid={invalid}
              multiline
            />
          )}
        </ControlledField>
      </FieldGroup>

      <div className="grid min-w-0 grid-cols-2 gap-4">
        <GridCell>
          <ControlledField name="projectId" control={form.control}>
            {(field) => (
              <TaskProjectSelector
                value={field.value}
                onChange={field.onChange}
                projects={projects}
                inboxName={inboxName}
              />
            )}
          </ControlledField>
        </GridCell>

        <GridCell>
          <ControlledField name="urgency" control={form.control}>
            {(field) => (
              <TaskUrgencySelector
                value={field.value}
                onChange={field.onChange}
              />
            )}
          </ControlledField>
        </GridCell>

        <GridCell>
          <ControlledField name="due" control={form.control}>
            {(field) => (
              <TaskDueDatePicker
                value={field.value}
                onChange={field.onChange}
                required={requireDue}
              />
            )}
          </ControlledField>
        </GridCell>

        <GridCell>
          <ControlledField name="energy" control={form.control}>
            {(field) => (
              <TaskEnergySelector
                value={field.value}
                onChange={field.onChange}
              />
            )}
          </ControlledField>
        </GridCell>

        <div className="col-span-2 min-w-0">
          <Controller
            name="dependencies"
            control={form.control}
            render={() => (
              <Field>
                <TaskDependenciesPopover
                  selectedIds={form.getValues("dependencies")}
                  onToggle={toggleDependency}
                  onClear={() => form.setValue("dependencies", [])}
                  tasks={tasks}
                  projects={projects}
                  inboxName={inboxName}
                  currentTaskId={currentTaskId}
                />
              </Field>
            )}
          />
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" form="task-form" disabled={isTitleEmpty}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
};

import type { FC } from "react";
import { Pencil } from "lucide-react";
import type { z } from "zod";
import { UPDATE_TASK_TOOL_NAME, taskToolSchemas } from "@/lib/ai/tools/tasks";
import { COLUMN_LABELS } from "@/lib/store/tasks/types";
import {
  DetailTitle,
  EmptyNote,
  ErrorNote,
  KeyValueList,
  ResultBadge,
  SummaryRow,
  SummaryStatus,
  SummaryText,
  blockErrorOf,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { TaskLine } from "./parts";

const schema = taskToolSchemas[UPDATE_TASK_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({
  block,
  input,
  output,
}) => {
  const task = output?.task ?? null;
  const label = task?.title ?? input?.title ?? input?.task ?? null;

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {output?.blockedBy?.length ? (
          <ResultBadge tone="error">blocked</ResultBadge>
        ) : null}
        {task ? <ResultBadge>{COLUMN_LABELS[task.status]}</ResultBadge> : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const changesOf = (input: Input): { label: string; value: string }[] => {
  const entries: { label: string; value: string }[] = [];

  if (input.title !== undefined) {
    entries.push({ label: "Title", value: input.title });
  }
  if (input.description !== undefined) {
    entries.push({
      label: "Description",
      value: input.description ?? "clear",
    });
  }
  if (input.status !== undefined) {
    entries.push({ label: "Status", value: COLUMN_LABELS[input.status] });
  }
  if (input.urgency !== undefined) {
    entries.push({ label: "Urgency", value: input.urgency ?? "clear" });
  }
  if (input.energy !== undefined) {
    entries.push({
      label: "Energy",
      value: input.energy ? `${input.energy}/5` : "clear",
    });
  }
  if (input.due !== undefined) {
    entries.push({ label: "Due", value: input.due ?? "clear" });
  }
  if (input.project !== undefined) {
    entries.push({ label: "Project", value: input.project ?? "Inbox" });
  }
  if (input.dependsOn !== undefined) {
    entries.push({
      label: "Depends on",
      value: input.dependsOn?.length ? input.dependsOn.join(", ") : "none",
    });
  }

  return entries;
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const error = blockErrorOf(block);
  if (error) return <ErrorNote>{error}</ErrorNote>;

  if (block.state === "executing") {
    const entries = input ? changesOf(input) : [];

    return (
      <div className="flex flex-col gap-2">
        <DetailTitle title={input?.title ?? input?.task ?? "Task"} />
        {entries.length > 0 ? (
          <KeyValueList entries={entries} />
        ) : (
          <EmptyNote>No changes.</EmptyNote>
        )}
      </div>
    );
  }

  if (output?.task) return <TaskLine task={output.task} />;

  return <EmptyNote>{output ? "Nothing changed." : "Waiting…"}</EmptyNote>;
};

export const renderer = defineRenderer<Input, Output>({
  icon: Pencil,
  title: "Updated task",
  consequence: "write",
  verb: "Update",
  executingTitle: "Updating task",
  intent: (input) => {
    const label = input.title ?? input.task;
    return input.status
      ? `Move “${label}” to ${COLUMN_LABELS[input.status]}`
      : `Update “${label}”`;
  },
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

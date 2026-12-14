import type { FC } from "react";
import { Plus } from "lucide-react";
import type { z } from "zod";
import { CREATE_TASKS_TOOL_NAME, taskToolSchemas } from "@/lib/ai/tools/tasks";
import {
  EmptyNote,
  ErrorNote,
  ListRow,
  MetaLine,
  ResultBadge,
  RowList,
  SummaryRow,
  SummaryStatus,
  SummaryText,
  blockErrorOf,
  formatCount,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { TaskLine } from "./parts";

const schema = taskToolSchemas[CREATE_TASKS_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({
  block,
  input,
  output,
}) => {
  const created = output?.created ?? [];
  const requested = input?.tasks ?? [];
  const label = created[0]?.title ?? requested[0]?.title ?? null;
  const count = created.length || requested.length;

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {count > 0 ? (
          <ResultBadge>{formatCount(count, "task")}</ResultBadge>
        ) : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const error = blockErrorOf(block);
  if (error) return <ErrorNote>{error}</ErrorNote>;

  if (block.state === "executing") {
    const pending = input?.tasks ?? [];
    return pending.length === 0 ? (
      <EmptyNote>Creating tasks…</EmptyNote>
    ) : (
      <RowList maxHeightClass="max-h-72">
        {pending.map((task, index) => (
          <ListRow key={index}>
            <span className="min-w-0 truncate text-xs text-foreground">
              {task.title}
            </span>
            <MetaLine
              items={[task.project, task.due, task.status, task.urgency]}
            />
          </ListRow>
        ))}
      </RowList>
    );
  }

  if (output === null) return <EmptyNote>Waiting…</EmptyNote>;

  return output.created.length === 0 ? (
    <EmptyNote>No tasks were created.</EmptyNote>
  ) : (
    <RowList maxHeightClass="max-h-72">
      {output.created.map((task) => (
        <TaskLine key={task.id} task={task} />
      ))}
    </RowList>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: Plus,
  title: "Created tasks",
  consequence: "write",
  verb: "Create",
  executingTitle: "Creating tasks",
  intent: (input) =>
    input.tasks.length === 1
      ? `Create “${input.tasks[0].title}”`
      : `Create ${formatCount(input.tasks.length, "task")}`,
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

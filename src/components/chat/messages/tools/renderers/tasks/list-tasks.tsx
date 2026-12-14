import type { FC } from "react";
import { ListTodo } from "lucide-react";
import type { z } from "zod";
import { LIST_TASKS_TOOL_NAME, taskToolSchemas } from "@/lib/ai/tools/tasks";
import { COLUMN_LABELS } from "@/lib/store/tasks/types";
import {
  DetailGate,
  EmptyNote,
  ResultBadge,
  RowList,
  SummaryRow,
  SummaryStatus,
  SummaryText,
  formatCount,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { TaskLine } from "./parts";

const schema = taskToolSchemas[LIST_TASKS_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({
  block,
  input,
  output,
}) => {
  const label = input?.query
    ? `“${input.query}”`
    : (input?.project ?? (input?.status ? COLUMN_LABELS[input.status] : null));

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {output ? (
          <>
            <ResultBadge>
              {formatCount(output.tasks.length, "task")}
            </ResultBadge>
            {output.counts.dueToday > 0 ? (
              <ResultBadge>{output.counts.dueToday} due today</ResultBadge>
            ) : null}
            {output.counts.blocked > 0 ? (
              <ResultBadge>{output.counts.blocked} blocked</ResultBadge>
            ) : null}
          </>
        ) : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, output }) => (
  <DetailGate block={block} executingLabel="Reading tasks…">
    {output === null ? (
      <EmptyNote>Waiting…</EmptyNote>
    ) : output.tasks.length === 0 ? (
      <EmptyNote>No tasks match.</EmptyNote>
    ) : (
      <div className="flex flex-col gap-2">
        <RowList maxHeightClass="max-h-72">
          {output.tasks.map((task) => (
            <TaskLine key={task.id} task={task} />
          ))}
        </RowList>
        {output.truncated ? (
          <EmptyNote>Showing the first {output.tasks.length}.</EmptyNote>
        ) : null}
      </div>
    )}
  </DetailGate>
);

export const renderer = defineRenderer<Input, Output>({
  icon: ListTodo,
  title: "Listed tasks",
  consequence: "read",
  verb: "List",
  executingTitle: "Listing tasks",
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

import type { FC } from "react";
import { Trash2 } from "lucide-react";
import type { z } from "zod";
import { DELETE_TASKS_TOOL_NAME, taskToolSchemas } from "@/lib/ai/tools/tasks";
import {
  EmptyNote,
  ErrorNote,
  ListRow,
  ResultBadge,
  RowList,
  SummaryRow,
  SummaryStatus,
  SummaryText,
  blockErrorOf,
  formatCount,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";

const schema = taskToolSchemas[DELETE_TASKS_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({
  block,
  input,
  output,
}) => {
  const requested = input?.tasks.length ?? 0;
  const missing = output?.notFound.length ?? 0;

  return (
    <SummaryRow>
      {requested > 0 ? (
        <SummaryText>{formatCount(requested, "task")}</SummaryText>
      ) : null}
      <SummaryStatus block={block}>
        {output ? (
          <ResultBadge>
            {formatCount(output.deleted.length, "deleted", "deleted")}
          </ResultBadge>
        ) : null}
        {missing > 0 ? (
          <ResultBadge tone="error">
            {formatCount(missing, "missing", "missing")}
          </ResultBadge>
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
      <EmptyNote>Deleting tasks…</EmptyNote>
    ) : (
      <RowList maxHeightClass="max-h-72">
        {pending.map((reference, index) => (
          <ListRow key={`${reference}-${index}`}>
            <span className="min-w-0 truncate text-xs text-foreground">
              {reference}
            </span>
          </ListRow>
        ))}
      </RowList>
    );
  }

  if (output === null) return <EmptyNote>Waiting…</EmptyNote>;

  return (
    <div className="flex flex-col gap-2">
      {output.deleted.length === 0 ? (
        <EmptyNote>No tasks were deleted.</EmptyNote>
      ) : (
        <RowList maxHeightClass="max-h-72">
          {output.deleted.map((title) => (
            <ListRow key={title}>
              <span className="text-xs text-foreground">{title}</span>
            </ListRow>
          ))}
        </RowList>
      )}
      {output.notFound.length > 0 ? (
        <ErrorNote>Not found: {output.notFound.join(", ")}</ErrorNote>
      ) : null}
    </div>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: Trash2,
  title: "Deleted tasks",
  consequence: "write",
  verb: "Delete",
  executingTitle: "Deleting tasks",
  danger: true,
  intent: (input) =>
    input.tasks.length === 1
      ? `Delete “${input.tasks[0]}”`
      : `Delete ${formatCount(input.tasks.length, "task")}`,
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

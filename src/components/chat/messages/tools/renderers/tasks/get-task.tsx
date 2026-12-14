import type { FC } from "react";
import { ClipboardList } from "lucide-react";
import type { z } from "zod";
import { GET_TASK_TOOL_NAME, taskToolSchemas } from "@/lib/ai/tools/tasks";
import { COLUMN_LABELS } from "@/lib/store/tasks/types";
import {
  Chip,
  DetailGate,
  DetailTitle,
  EmptyNote,
  KeyValueList,
  ResultBadge,
  SummaryRow,
  SummaryStatus,
  SummaryText,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";

const schema = taskToolSchemas[GET_TASK_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({
  block,
  input,
  output,
}) => {
  const task = output?.task ?? null;
  const label = task?.title ?? input?.task ?? null;
  const missing = output !== null && output.found === false;

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {missing ? <ResultBadge tone="error">not found</ResultBadge> : null}
        {task ? <ResultBadge>{COLUMN_LABELS[task.status]}</ResultBadge> : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, output }) => {
  const task = output?.task ?? null;

  return (
    <DetailGate block={block} executingLabel="Reading task…">
      {!task ? (
        <EmptyNote>
          {output?.error ?? "This task no longer exists."}
        </EmptyNote>
      ) : (
        <div className="flex flex-col gap-2.5">
          <DetailTitle title={task.title} />
          <KeyValueList
            entries={[
              { label: "Status", value: COLUMN_LABELS[task.status] },
              { label: "Project", value: task.project ?? "Inbox" },
              { label: "Due", value: task.due ?? "—" },
              { label: "Urgency", value: task.urgency ?? "—" },
              {
                label: "Energy",
                value: task.energy ? `${task.energy}/5` : "—",
              },
              { label: "Blocked", value: task.blocked ? "Yes" : "No" },
              ...(task.dependencies.length > 0
                ? [
                    {
                      label: "Depends on",
                      value: (
                        <span className="flex flex-wrap gap-1">
                          {task.dependencies.map((dependency) => (
                            <Chip key={dependency.id}>
                              {dependency.title} ({COLUMN_LABELS[
                                dependency.status
                              ].toLowerCase()})
                            </Chip>
                          ))}
                        </span>
                      ),
                    },
                  ]
                : []),
            ]}
          />
          {task.description ? (
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
              {task.description}
            </p>
          ) : null}
        </div>
      )}
    </DetailGate>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: ClipboardList,
  title: "Read task",
  consequence: "read",
  verb: "Read",
  executingTitle: "Reading task",
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

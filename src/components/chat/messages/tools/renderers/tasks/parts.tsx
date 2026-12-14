import type { FC } from "react";
import { COLUMN_LABELS } from "@/lib/store/tasks/types";
import type { TaskRow } from "@/lib/ai/tools/tasks";
import { DateStamp, ListRow, MetaLine } from "../../shared";

/** One task, rendered the same way in every tasks tool preview. */
export const TaskLine: FC<{ task: TaskRow }> = ({ task }) => (
  <ListRow>
    <div className="flex min-w-0 items-center gap-2">
      <span className="min-w-0 flex-1 truncate text-xs text-foreground">
        {task.title}
      </span>
      <DateStamp value={task.due} />
    </div>
    <MetaLine
      items={[
        COLUMN_LABELS[task.status],
        task.project,
        task.blocked ? "blocked" : null,
        task.urgency ? `${task.urgency} urgency` : null,
        task.energy ? `energy ${task.energy}/5` : null,
      ]}
    />
  </ListRow>
);

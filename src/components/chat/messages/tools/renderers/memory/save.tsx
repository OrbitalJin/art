import type { FC } from "react";
import { NotebookPen } from "lucide-react";
import type { z } from "zod";
import {
  MEMORY_SAVE_TOOL_NAME,
  memoryToolSchemas,
} from "@/lib/ai/tools/memory";
import {
  EmptyNote,
  ErrorNote,
  ResultBadge,
  SummaryRow,
  SummaryStatus,
  SummaryText,
  blockErrorOf,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { MemoryItemDetail } from "./parts";

const schema = memoryToolSchemas[MEMORY_SAVE_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

/**
 * A single save's entry. The transcript flow groups every save in a message
 * into one capture row, so this surface is only used by approval previews and
 * as the parse schema for that row.
 */
const Summary: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const label = output?.item?.statement ?? input?.statement ?? null;
  const pending = output?.status === "pending";

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {output?.ok ? (
          <ResultBadge>{pending ? "pending review" : "saved"}</ResultBadge>
        ) : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const error = blockErrorOf(block);
  if (error) return <ErrorNote>{error}</ErrorNote>;

  if (block.state === "executing") {
    return (
      <EmptyNote>
        {input?.statement ? `Saving “${input.statement}”…` : "Saving memory…"}
      </EmptyNote>
    );
  }

  if (output === null) return <EmptyNote>Waiting…</EmptyNote>;

  if (!output.ok) {
    return <ErrorNote>{output.error ?? "This memory could not be saved."}</ErrorNote>;
  }

  return output.item ? (
    <MemoryItemDetail item={output.item} />
  ) : (
    <EmptyNote>The memory was saved.</EmptyNote>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: NotebookPen,
  title: "Remembered",
  consequence: "write",
  verb: "Remember",
  executingTitle: "Remembering",
  intent: (input) => `Remember “${input.statement}”`,
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

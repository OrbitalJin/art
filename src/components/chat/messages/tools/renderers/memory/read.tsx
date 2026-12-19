import type { FC } from "react";
import { BookOpen } from "lucide-react";
import type { z } from "zod";
import {
  MEMORY_READ_TOOL_NAME,
  memoryToolSchemas,
} from "@/lib/ai/tools/memory";
import {
  DetailGate,
  EmptyNote,
  ResultBadge,
  SummaryRow,
  SummaryStatus,
  SummaryText,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { MemoryItemDetail } from "./parts";

const schema = memoryToolSchemas[MEMORY_READ_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const label = output?.item?.statement ?? input?.id ?? null;
  const missing = output !== null && output.found === false;

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {missing ? <ResultBadge tone="error">not found</ResultBadge> : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, output }) => {
  const item = output?.item ?? null;

  return (
    <DetailGate block={block} executingLabel="Reading memory…">
      {!item ? (
        <EmptyNote>{output?.error ?? "This memory no longer exists."}</EmptyNote>
      ) : (
        <MemoryItemDetail item={item} />
      )}
    </DetailGate>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: BookOpen,
  title: "Read memory",
  consequence: "read",
  verb: "Read",
  executingTitle: "Reading memory",
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

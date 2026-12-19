import type { FC } from "react";
import { PencilLine } from "lucide-react";
import type { z } from "zod";
import {
  SHARD_UPDATE_TOOL_NAME,
  shardToolSchemas,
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

const schema = shardToolSchemas[SHARD_UPDATE_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const label = output?.item?.statement ?? input?.statement ?? input?.id ?? null;

  return (
    <SummaryRow>
      {label ? <SummaryText title={label}>{label}</SummaryText> : null}
      <SummaryStatus block={block}>
        {output?.ok ? <ResultBadge>updated</ResultBadge> : null}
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
        {input?.statement ? `Saving “${input.statement}”…` : "Updating shard…"}
      </EmptyNote>
    );
  }

  if (output === null) return <EmptyNote>Waiting…</EmptyNote>;

  if (!output.ok) {
    return <ErrorNote>{output.error ?? "This shard could not be updated."}</ErrorNote>;
  }

  return output.item ? (
    <MemoryItemDetail item={output.item} />
  ) : (
    <EmptyNote>The shard was updated.</EmptyNote>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: PencilLine,
  title: "Update shard",
  consequence: "write",
  verb: "Update",
  executingTitle: "Updating shard",
  intent: (input) =>
    input.statement ? `Update shard to “${input.statement}”` : `Update ${input.id}`,
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

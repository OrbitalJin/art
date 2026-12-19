import type { FC } from "react";
import { Search } from "lucide-react";
import type { z } from "zod";
import {
  MEMORY_SEARCH_TOOL_NAME,
  memoryToolSchemas,
} from "@/lib/ai/tools/memory";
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
import { MemoryItemLine } from "./parts";

const schema = memoryToolSchemas[MEMORY_SEARCH_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

const Summary: FC<RendererProps<Input, Output>> = ({
  block,
  input,
  output,
}) => {
  const count = output?.count ?? 0;

  return (
    <SummaryRow>
      {input?.query ? (
        <SummaryText title={input.query}>“{input.query}”</SummaryText>
      ) : null}
      <SummaryStatus block={block}>
        {output ? (
          <ResultBadge>
            {count === 0
              ? "nothing found"
              : formatCount(count, "memory", "memories")}
          </ResultBadge>
        ) : null}
      </SummaryStatus>
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, output }) => {
  const error = blockErrorOf(block);
  if (error) return <ErrorNote>{error}</ErrorNote>;

  if (block.state === "executing") {
    return <EmptyNote>Searching memory…</EmptyNote>;
  }

  if (output === null) return <EmptyNote>Waiting…</EmptyNote>;

  if (output.items.length === 0) {
    return <EmptyNote>Nothing found in memory.</EmptyNote>;
  }

  return (
    <RowList maxHeightClass="max-h-72">
      {output.items.map((item) => (
        <ListRow key={item.id}>
          <MemoryItemLine item={item} />
        </ListRow>
      ))}
    </RowList>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: Search,
  title: "From memory",
  consequence: "result",
  verb: "Search",
  executingTitle: "Searching memory",
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

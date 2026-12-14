import type { FC } from "react";
import { Search } from "lucide-react";
import { CountSummary, plural } from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { ResultsDetail } from "./parts";
import { exaSearchInputSchema, exaSearchOutputSchema } from "@/lib/ai/tools/exa";
import type { ExaSearchInput, ExaSearchOutput } from "@/lib/ai/tools/exa";

const Summary: FC<RendererProps<ExaSearchInput, ExaSearchOutput>> = ({
  block,
  input,
  output,
}) => (
  <CountSummary
    block={block}
    label={input?.query ?? null}
    count={output?.results.length ?? 0}
    noun="result"
  />
);

const Detail: FC<RendererProps<ExaSearchInput, ExaSearchOutput>> = ({
  block,
  output,
}) => (
  <div className="flex flex-col gap-3">
    <ResultsDetail
      block={block}
      output={output}
      emptyLabel="No results found."
    />
  </div>
);

export const renderer = defineRenderer<ExaSearchInput, ExaSearchOutput>({
  icon: Search,
  title: "Searched the web",
  consequence: "read",
  verb: "Search",
  executingTitle: "Searching the web",
  outcome: (_input, output) =>
    Array.isArray(output?.results)
      ? plural(output.results.length, "result")
      : undefined,
  inputSchema: exaSearchInputSchema,
  outputSchema: exaSearchOutputSchema,
  Summary,
  Detail,
});

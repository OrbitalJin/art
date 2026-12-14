import type { FC } from "react";
import { Newspaper } from "lucide-react";
import { CountSummary, plural } from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { ResultsDetail } from "./parts";
import { exaNewsInputSchema, exaSearchOutputSchema } from "@/lib/ai/tools/exa";
import type { ExaNewsInput, ExaSearchOutput } from "@/lib/ai/tools/exa";

const Summary: FC<RendererProps<ExaNewsInput, ExaSearchOutput>> = ({
  block,
  input,
  output,
}) => (
  <CountSummary
    block={block}
    label={input?.query ?? null}
    count={output?.results.length ?? 0}
    noun="article"
  />
);

const Detail: FC<RendererProps<ExaNewsInput, ExaSearchOutput>> = ({
  block,
  output,
}) => (
  <ResultsDetail block={block} output={output} emptyLabel="No articles found." />
);

export const renderer = defineRenderer<ExaNewsInput, ExaSearchOutput>({
  icon: Newspaper,
  title: "Searched news",
  consequence: "result",
  verb: "News",
  executingTitle: "Searching news",
  surface: "card",
  outcome: (_input, output) =>
    Array.isArray(output?.results)
      ? plural(output.results.length, "result")
      : undefined,
  inputSchema: exaNewsInputSchema,
  outputSchema: exaSearchOutputSchema,
  Summary,
  Detail,
});

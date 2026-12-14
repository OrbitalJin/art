import type { FC } from "react";
import { Search } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import { defineRenderer, type RendererProps } from "../../types";
import { plural } from "../../shared";
import { FolderHits, SearchSummary } from "./parts";

type GrepFilesInput = z.infer<typeof fileToolSchemas.grep_files.input>;
type GrepFilesOutput = z.infer<typeof fileToolSchemas.grep_files.output>;

const Summary: FC<RendererProps<GrepFilesInput, GrepFilesOutput>> = ({
  input,
  output,
  block,
}) => (
  <SearchSummary
    label={input?.pattern ?? "—"}
    title={input?.pattern ?? undefined}
    noun="match"
    count={block.state === "executing" ? null : (output?.length ?? 0)}
  />
);

const Detail: FC<RendererProps<GrepFilesInput, GrepFilesOutput>> = ({
  input,
  output,
  block,
}) => {
  const hits = output ?? [];

  return (
    <FolderHits
      folder={input?.folder ?? null}
      executing={block.state === "executing"}
      hasHits={hits.length > 0}
      maxHeightClass="max-h-72"
    >
      {hits.map((hit, index) => (
        <li
          key={`${hit.path}-${hit.line}-${index}`}
          className="flex flex-col gap-0.5 py-1.5"
        >
          <span className="font-mono text-2xs break-all text-muted-foreground/50">
            {hit.path}:{hit.line}
          </span>
          <span className="font-mono text-2xs break-all whitespace-pre-wrap text-foreground/80">
            {hit.text}
          </span>
        </li>
      ))}
    </FolderHits>
  );
};

export const renderer = defineRenderer<GrepFilesInput, GrepFilesOutput>({
  icon: Search,
  title: "Searched contents",
  consequence: "read",
  verb: "Search",
  executingTitle: "Searching contents",
  outcome: (_input, output) =>
    Array.isArray(output)
      ? plural(output.length, "match", "matches")
      : undefined,
  inputSchema: fileToolSchemas.grep_files.input,
  outputSchema: fileToolSchemas.grep_files.output,
  Summary,
  Detail,
});

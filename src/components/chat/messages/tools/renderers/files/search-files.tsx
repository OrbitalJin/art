import type { FC } from "react";
import { FileSearch } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import { defineRenderer, type RendererProps } from "../../types";
import { plural } from "../../shared";
import { FolderHits, SearchSummary } from "./parts";

type SearchFilesInput = z.infer<typeof fileToolSchemas.search_files.input>;
type SearchFilesOutput = z.infer<typeof fileToolSchemas.search_files.output>;

const Summary: FC<RendererProps<SearchFilesInput, SearchFilesOutput>> = ({
  input,
  output,
  block,
}) => (
  <SearchSummary
    label={input?.glob ?? "all files"}
    title={input?.glob ?? undefined}
    noun="file"
    count={block.state === "executing" ? null : (output?.length ?? 0)}
  />
);

const Detail: FC<RendererProps<SearchFilesInput, SearchFilesOutput>> = ({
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
      maxHeightClass="max-h-56"
    >
      {hits.map((hit, index) => (
        <li
          key={`${hit.path}-${index}`}
          className="py-1 font-mono text-2xs break-all text-content-primary"
        >
          {hit.path}
        </li>
      ))}
    </FolderHits>
  );
};

export const renderer = defineRenderer<SearchFilesInput, SearchFilesOutput>({
  icon: FileSearch,
  title: "Searched files",
  consequence: "read",
  verb: "Find",
  executingTitle: "Searching files",
  outcome: (_input, output) =>
    Array.isArray(output)
      ? plural(output.length, "match", "matches")
      : undefined,
  inputSchema: fileToolSchemas.search_files.input,
  outputSchema: fileToolSchemas.search_files.output,
  Summary,
  Detail,
});

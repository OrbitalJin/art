import type { FC } from "react";
import { Info } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import {
  EmptyNote,
  KeyValueList,
  formatBytes,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { pathOf } from "./helpers";
import { FilePath, FileSizeSummary } from "./parts";

type StatInput = z.infer<typeof fileToolSchemas.stat.input>;
type StatOutput = z.infer<typeof fileToolSchemas.stat.output>;

const Summary: FC<RendererProps<StatInput, StatOutput>> = ({ input, output }) => (
  <FileSizeSummary path={pathOf(input).path} size={output?.size} />
);

const Detail: FC<RendererProps<StatInput, StatOutput>> = ({
  input,
  output,
}) => {
  const { folder, path } = pathOf(input);
  const type = output?.isDirectory ? "Directory" : "File";
  const modified = output?.mtime
    ? new Date(output.mtime).toLocaleString()
    : "—";
  const readOnly = output?.readonly ? "Yes" : "No";

  return (
    <div className="flex flex-col gap-2.5">
      <FilePath folder={folder} path={path} />
      {output ? (
        <KeyValueList
          entries={[
            { label: "Type", value: type },
            { label: "Size", value: formatBytes(output.size) },
            { label: "Modified", value: modified },
            { label: "Read only", value: readOnly },
          ]}
        />
      ) : (
        <EmptyNote>Waiting…</EmptyNote>
      )}
    </div>
  );
};

export const renderer = defineRenderer<StatInput, StatOutput>({
  icon: Info,
  title: "Inspected path",
  consequence: "read",
  verb: "Check",
  executingTitle: "Inspecting path",
  outcome: (_input, output) => (output?.isDirectory ? "folder" : "file"),
  inputSchema: fileToolSchemas.stat.input,
  outputSchema: fileToolSchemas.stat.output,
  Summary,
  Detail,
});

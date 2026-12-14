import type { FC } from "react";
import { FileType2 } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import {
  EmptyNote,
  KeyValueList,
  formatBytes,
  sizeLabel,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { pathOf } from "./helpers";
import { FilePath, FileSizeSummary } from "./parts";

type ReadMediaInput = z.infer<typeof fileToolSchemas.read_pdf.input>;
type MediaOutput = z.infer<typeof fileToolSchemas.read_pdf.output>;

const Summary: FC<RendererProps<ReadMediaInput, MediaOutput>> = ({ input, output }) => (
  <FileSizeSummary path={pathOf(input).path} size={output?.size} />
);

const Detail: FC<RendererProps<ReadMediaInput, MediaOutput>> = ({
  input,
  output,
}) => {
  const { folder, path } = pathOf(input);

  if (!output) {
    return (
      <div className="flex flex-col gap-2.5">
        <FilePath folder={folder} path={path} />
        <EmptyNote>Waiting…</EmptyNote>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <FilePath folder={folder} path={path} />
      <KeyValueList
        entries={[
          { label: "Type", value: output.mediaType },
          { label: "Size", value: formatBytes(output.size) },
        ]}
      />
      <EmptyNote>PDF sent to the model.</EmptyNote>
    </div>
  );
};

export const renderer = defineRenderer<ReadMediaInput, MediaOutput>({
  icon: FileType2,
  title: "Read PDF",
  consequence: "read",
  verb: "Read",
  executingTitle: "Reading PDF",
  outcome: (_input, output) =>
    typeof output?.size === "number" ? sizeLabel(output.size) : undefined,
  inputSchema: fileToolSchemas.read_pdf.input,
  outputSchema: fileToolSchemas.read_pdf.output,
  Summary,
  Detail,
});

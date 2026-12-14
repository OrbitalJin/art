import type { FC } from "react";
import { FileText } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import {
  EmptyNote,
  MetaLine,
  ResultBadge,
  SummaryRow,
  countLines,
  formatCount,
  plural,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { pathOf } from "./helpers";
import { FileContent, FileName, FilePath } from "./parts";

type ReadFileInput = z.infer<typeof fileToolSchemas.read_file.input>;
type ReadFileOutput = z.infer<typeof fileToolSchemas.read_file.output>;

const Summary: FC<RendererProps<ReadFileInput, ReadFileOutput>> = ({
  input,
  output,
}) => {
  const { path } = pathOf(input);

  return (
    <SummaryRow>
      <FileName path={path} />
      {output !== null ? (
        <ResultBadge>
          {formatCount(countLines(output.content), "line")}
        </ResultBadge>
      ) : null}
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<ReadFileInput, ReadFileOutput>> = ({
  input,
  output,
}) => {
  const { folder, path } = pathOf(input);

  return (
    <div className="flex flex-col gap-2.5">
      <FilePath folder={folder} path={path} />
      {output !== null ? (
        <>
          {output.truncated ? (
            <MetaLine
              items={[
                `lines ${output.startLine}–${output.startLine + countLines(output.content) - 1} of ${output.totalLines}`,
              ]}
            />
          ) : null}
          <FileContent text={output.content} />
        </>
      ) : (
        <EmptyNote>Waiting…</EmptyNote>
      )}
    </div>
  );
};

export const renderer = defineRenderer<ReadFileInput, ReadFileOutput>({
  icon: FileText,
  title: "Read file",
  consequence: "read",
  verb: "Read",
  executingTitle: "Reading file",
  outcome: (_input, output) =>
    typeof output?.totalLines === "number"
      ? plural(output.totalLines, "line")
      : undefined,
  inputSchema: fileToolSchemas.read_file.input,
  outputSchema: fileToolSchemas.read_file.output,
  Summary,
  Detail,
});

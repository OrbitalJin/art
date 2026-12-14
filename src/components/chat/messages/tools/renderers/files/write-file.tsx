import type { FC } from "react";
import { FilePlus } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import {
  DiffPanel,
  EmptyNote,
  ResultBadge,
  SummaryRow,
  countLines,
  lineCount,
  plural,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { pathOf } from "./helpers";
import { FileName, FilePath } from "./parts";

type WriteFileInput = z.infer<typeof fileToolSchemas.write_file.input>;
type WriteFileOutput = z.infer<typeof fileToolSchemas.write_file.output>;

const Summary: FC<RendererProps<WriteFileInput, WriteFileOutput>> = ({
  input,
}) => {
  const { path } = pathOf(input);
  const content = input?.content ?? null;

  return (
    <SummaryRow>
      <FileName path={path} />
      {content ? (
        <ResultBadge tone="success">+{countLines(content)}</ResultBadge>
      ) : null}
      {input?.append ? <ResultBadge>append</ResultBadge> : null}
    </SummaryRow>
  );
};

const Detail: FC<RendererProps<WriteFileInput, WriteFileOutput>> = ({
  input,
}) => {
  const { folder, path } = pathOf(input);
  const content = input?.content ?? null;

  return (
    <div className="flex flex-col gap-2.5">
      <FilePath folder={folder} path={path} />
      {content ? (
        <DiffPanel added={content} />
      ) : (
        <EmptyNote>Waiting…</EmptyNote>
      )}
    </div>
  );
};

export const renderer = defineRenderer<WriteFileInput, WriteFileOutput>({
  icon: FilePlus,
  title: "Wrote file",
  consequence: "write",
  verb: "Write",
  executingTitle: "Writing file",
  outcome: (input) => {
    const content = input?.content;
    if (!content) return input?.append ? "appended" : "written";
    return `+${lineCount(content)}`;
  },
  intent: (input) => {
    const path = input?.path || undefined;
    const content = input?.content;
    const size = content ? ` (${plural(lineCount(content), "line")})` : "";
    return input?.append
      ? `Append to ${path ?? "the file"}${size}.`
      : `Write ${path ?? "a file"}${size}.`;
  },
  inputSchema: fileToolSchemas.write_file.input,
  outputSchema: fileToolSchemas.write_file.output,
  Summary,
  Detail,
});

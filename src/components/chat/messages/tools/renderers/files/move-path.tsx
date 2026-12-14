import { MoveRight } from "lucide-react";
import type { z } from "zod";
import { fileToolSchemas } from "@/lib/ai/tools/files";
import { defineRenderer } from "../../types";
import { MoveDetail, MoveSummary } from "./parts";

type MoveInput = z.infer<typeof fileToolSchemas.move_path.input>;
type MoveOutput = z.infer<typeof fileToolSchemas.move_path.output>;

const baseName = (path: string): string =>
  path.split(/[\\/]/).filter(Boolean).pop() ?? path;

export const renderer = defineRenderer<MoveInput, MoveOutput>({
  icon: MoveRight,
  title: "Moved path",
  consequence: "write",
  verb: "Move",
  executingTitle: "Moving path",
  outcome: () => "renamed",
  intent: (input) => {
    const from = input?.from;
    const to = input?.to;
    return from && to
      ? `${baseName(from) !== baseName(to) ? "Rename" : "Move"} ${from} to ${to}.`
      : "Move a path.";
  },
  inputSchema: fileToolSchemas.move_path.input,
  outputSchema: fileToolSchemas.move_path.output,
  Summary: MoveSummary,
  Detail: MoveDetail,
});

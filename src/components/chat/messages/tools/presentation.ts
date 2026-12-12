import type { ToolCallBlock } from "@/lib/store/session/types";
import type { ToolRendererEntry } from "./types";

/** The headline for a card: the executing title while running, else title. */
export const surfaceTitle = (
  block: ToolCallBlock,
  entry: ToolRendererEntry,
): string =>
  block.state === "executing" && entry.executingTitle
    ? `${entry.executingTitle}…`
    : entry.title;

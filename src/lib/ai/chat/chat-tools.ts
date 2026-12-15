import type { ToolSet } from "ai";
import { askUserTools } from "@/lib/ai/tools/ask-user";
import { doneTools } from "@/lib/ai/tools/done";
import { searchTools } from "@/lib/ai/tools/exa";
import { fileTools } from "@/lib/ai/tools/files";
import { journalTools } from "@/lib/ai/tools/journal";
import { fetchMacrosTools, nutritionTools } from "@/lib/ai/tools/nutrition";
import { planTools } from "@/lib/ai/tools/plan";
import { sheetsTools } from "@/lib/ai/tools/sheets";
import { tasksTools } from "@/lib/ai/tools/tasks";
import { youtubeTools } from "@/lib/ai/tools/youtube";

/**
 * Every tool the runtime knows about, built once so the SDK can validate and
 * convert UI messages whose tool set may not match this turn's active tools.
 * Execution always uses the per-turn set from `prepareCall`; this object only
 * supplies names, schemas, and output conversion.
 *
 * Signal and session-bound tools get placeholder deps: they are never executed
 * from here.
 */
export const CHAT_TOOLS = {
  ...searchTools(),
  ...nutritionTools(),
  ...fetchMacrosTools(),
  ...journalTools(),
  ...tasksTools(),
  ...planTools(""),
  ...askUserTools(""),
  ...doneTools(),
  ...youtubeTools(),
  ...sheetsTools(),
  ...fileTools({ roots: [] }),
} satisfies ToolSet;

export type ChatTools = typeof CHAT_TOOLS;

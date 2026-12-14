import type { SessionMeta } from "@/lib/store/session/types";
import type { ToolSet } from "ai";
import { searchTools } from "./exa";
import { READ_SHEET_TOOL_NAME, sheetsTools } from "./sheets";
import { fileTools } from "./files";
import { askUserTools } from "./ask-user";
import { doneTools } from "./done";
import { planTools } from "./plan";
import { youtubeTools } from "./youtube";
import { fetchMacrosTools, nutritionTools } from "./nutrition";
import { journalTools } from "./journal";
import { tasksTools } from "./tasks";
import { applyPolicy } from "./policy";
import { isMutating } from "./define";
import { useSettingsStore } from "@/lib/store/use-settings-store";

/**
 * Search is a built-in read capability, not scope. A quick turn keeps every
 * read tool but drops planning, clarifying questions, writes, and `done`.
 */
export const toolsFor = async (
  session: SessionMeta,
  quick: boolean,
  web: boolean,
): Promise<ToolSet> => {
  const on = session.groups;
  const tools: ToolSet = {
    ...(web ? searchTools() : {}),
    ...nutritionTools(),
    ...(useSettingsStore.getState().keys?.usda ? fetchMacrosTools() : {}),
    ...journalTools(),
    ...(on.tasks ? tasksTools() : {}),
    ...(quick
      ? {}
      : {
          ...(on.plan ? planTools(session.id) : {}),
          ...(on.askUser ? askUserTools(session.id) : {}),
          ...doneTools(),
        }),
    ...(on.youtube ? youtubeTools() : {}),
    ...(on[READ_SHEET_TOOL_NAME] ? sheetsTools() : {}),
    ...(on.files && session.folders?.length
      ? fileTools({ roots: session.folders })
      : {}),
  };

  if (!quick) return applyPolicy(tools, session.accessMode, session.id);

  const reads: ToolSet = {};
  for (const [name, entry] of Object.entries(tools)) {
    if (!isMutating(entry)) reads[name] = entry;
  }
  return reads;
};

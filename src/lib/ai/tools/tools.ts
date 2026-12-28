import type { AccessMode, SessionMeta } from "@/lib/store/session/types";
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
import { shardTools } from "./memory";
import { applyPolicy } from "./policy";
import { isMutating } from "./define";
import {
  memoryPermissions,
  sessionMemoryEnabled,
  toolAllowedByMemory,
  type MemoryPermissions,
} from "@/lib/memory/mode";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useSessionIndex } from "@/lib/store/session/index-store";

/**
 * The live memory permission matrix for a session and turn. Global mode,
 * session switch, and access mode are read from the stores so a resumed
 * approval or in-flight tool call cannot replay stale memory access.
 */
export const liveMemoryPermissions = (
  session: SessionMeta,
  accessModeOverride?: AccessMode,
): MemoryPermissions => {
  const settings = useSettingsStore.getState();
  const live = useSessionIndex.getState().getMeta(session.id) ?? session;
  return memoryPermissions({
    mode: settings.memoryMode,
    sessionEnabled: sessionMemoryEnabled(live, settings.memoryNewSessions),
    accessMode: accessModeOverride ?? live.accessMode,
  });
};

/**
 * Search is a built-in read capability, not scope.
 *
 * Memory tools follow the live permission matrix: off or a private session
 * exposes none, and read-only keeps recall and drops capture.
 */
export const toolsFor = async (
  session: SessionMeta,
  web: boolean,
  accessModeOverride?: AccessMode,
): Promise<ToolSet> => {
  const on = session.groups;
  const accessMode = accessModeOverride ?? session.accessMode;
  const permissions = liveMemoryPermissions(session, accessModeOverride);
  const canAct = accessMode !== "readonly";

  const memoryEntries = Object.fromEntries(
    Object.entries(
      shardTools({
        sessionId: session.id,
        accessMode,
        getPermissions: () => liveMemoryPermissions(session, accessModeOverride),
      }),
    ).filter(
      ([name, entry]) =>
        toolAllowedByMemory(name, permissions) &&
        // Readonly is already reflected in `permissions`; keep the write
        // marker as the last line of defence.
        !(isMutating(entry) && !permissions.writes),
    ),
  );

  const tools: ToolSet = {
    ...(web ? searchTools() : {}),
    ...nutritionTools(),
    ...(useSettingsStore.getState().keys?.usda ? fetchMacrosTools() : {}),
    ...journalTools(),
    ...memoryEntries,
    ...(on.tasks ? tasksTools() : {}),
    ...(canAct
      ? {
          ...(on.plan ? planTools(session.id) : {}),
          ...(on.askUser ? askUserTools(session.id) : {}),
          ...doneTools(),
        }
      : {}),
    ...(on.youtube ? youtubeTools() : {}),
    ...(on[READ_SHEET_TOOL_NAME] ? sheetsTools() : {}),
    ...(session.folders?.length
      ? fileTools({ roots: session.folders })
      : {}),
  };

  return applyPolicy(tools, accessMode);
};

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
import { shardTools } from "./memory";
import { applyPolicy } from "./policy";
import { isMutating } from "./define";
import {
  memoryPermissions,
  memoryToolNames,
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
  explicitQuick = false,
): MemoryPermissions => {
  const settings = useSettingsStore.getState();
  const live = useSessionIndex.getState().getMeta(session.id) ?? session;
  return memoryPermissions({
    mode: settings.memoryMode,
    sessionEnabled: sessionMemoryEnabled(live, settings.memoryNewSessions),
    accessMode: live.accessMode,
    quick: explicitQuick,
  });
};

/**
 * Search is a built-in read capability, not scope. A quick turn keeps every
 * read tool but drops planning, clarifying questions, writes, and `done`.
 *
 * Memory tools follow the live permission matrix: off or a private session
 * exposes none, read-only keeps recall and drops capture, and an explicit
 * quick one-off also drops capture.
 */
export const toolsFor = async (
  session: SessionMeta,
  quick: boolean,
  web: boolean,
  explicitQuick = quick,
): Promise<ToolSet> => {
  const on = session.groups;
  const permissions = liveMemoryPermissions(session, explicitQuick);

  const memoryEntries = Object.fromEntries(
    Object.entries(
      shardTools({
        sessionId: session.id,
        accessMode: session.accessMode,
        explicitQuick,
        getPermissions: () => liveMemoryPermissions(session, explicitQuick),
      }),
    ).filter(
      ([name, entry]) =>
        toolAllowedByMemory(name, permissions) &&
        // Readonly and quick are already reflected in `permissions`; keep the
        // write marker as the last line of defence.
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

  if (!quick) return applyPolicy(tools, session.accessMode);

  const reads: ToolSet = {};
  for (const [name, entry] of Object.entries(tools)) {
    // Memory writes survive a chat-style quick turn; explicit quick already
    // dropped them through `permissions.writes`.
    const memoryWrite = memoryToolNames.write.has(name);
    if (!isMutating(entry) || (memoryWrite && permissions.writes)) {
      reads[name] = entry;
    }
  }
  return reads;
};

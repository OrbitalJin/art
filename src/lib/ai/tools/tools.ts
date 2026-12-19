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
  memoryOn,
  memoryPermissions,
  memoryToolNames,
  sessionMemoryEnabled,
  toolAllowedByMemory,
  type MemoryPermissions,
} from "@/lib/memory/mode";
import type { MemoryTurn } from "@/lib/memory/prompt";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useSessionIndex } from "@/lib/store/session/index-store";

/**
 * Search is a built-in read capability, not scope. A quick turn keeps every
 * read tool but drops planning, clarifying questions, writes, and `done`.
 *
 * Memory has its own switch. When the turn carries a snapshot, that snapshot's
 * `enabled` decides memory access so the prompt and the tools agree; a direct
 * call without one falls back to the live settings/session matrix.
 */
export const toolsFor = async (
  session: SessionMeta,
  quick: boolean,
  web: boolean,
  memory?: MemoryTurn,
): Promise<ToolSet> => {
  const on = session.groups;
  const settings = useSettingsStore.getState();
  // A memory snapshot carries its own write decision: a quick chat turn keeps
  // memory writes because saving a shard is not agent work. Only the live
  // access mode can still take writes away.
  const snapshotWrites =
    memory?.writes ??
    memoryPermissions({
      mode: "auto",
      accessMode: session.accessMode,
      quick: false,
    }).writes;
  const permissions: MemoryPermissions = memory
    ? {
        enabled: memory.enabled,
        prompt: memory.enabled,
        reads: memory.enabled,
        writes:
          memory.enabled &&
          snapshotWrites &&
          session.accessMode !== "readonly",
        captureStatus: memory.mode === "ask" ? "pending" : "active",
      }
    : memoryPermissions({
        mode: settings.memoryMode,
        sessionEnabled: sessionMemoryEnabled(session, settings.memoryNewSessions),
        accessMode: session.accessMode,
        quick,
      });

  const memoryEntries = Object.fromEntries(
    Object.entries(
      shardTools({
        sessionId: session.id,
        mode: memory?.mode,
        // The tool set was assembled for a turn, but a write can execute after
        // the user toggles memory off, so the write path re-checks live state.
        sessionEnabled: () => {
          const live = useSessionIndex.getState().getMeta(session.id);
          const stored = useSettingsStore.getState();
          const sessionEnabled = sessionMemoryEnabled(
            live ?? session,
            stored.memoryNewSessions,
          );
          return memoryOn(memory?.mode ?? stored.memoryMode, sessionEnabled);
        },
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
    // Memory writes survive a quick chat turn; every other write does not.
    const memoryWrite = memoryToolNames.write.has(name);
    if (!isMutating(entry) || (memoryWrite && permissions.writes)) {
      reads[name] = entry;
    }
  }
  return reads;
};

import type { ModelId } from "@/lib/ai/models";
import { READ_SHEET_TOOL_NAME } from "@/lib/ai/tools/sheets";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionGroups, SessionMeta } from "./types";

/**
 * The default group state for a new session. This is the single source of
 * truth for defaults; the tools builder only reads the stored map.
 *
 * Search is always on, so a new session answers directly until the user puts
 * a folder or a tool in scope, which is what makes it a working session.
 */
export const defaultGroups = (): SessionGroups => ({
  plan: false,
  askUser: false,
  memory: false,
  youtube: false,
  files: false,
  tasks: false,
  [READ_SHEET_TOOL_NAME]: false,
});

interface CreateMetaOpts {
  title?: string;
  defaultModelId?: ModelId;
}

export const createMeta = ({
  title,
  defaultModelId,
}: CreateMetaOpts): SessionMeta => {
  const date = Date.now();
  const settings = useSettingsStore.getState();
  const modelId = defaultModelId ?? settings.defaultModel;

  return {
    id: crypto.randomUUID(),
    title: title ?? "New Session",
    accessMode: settings.defaultAccessMode,
    groups: { ...defaultGroups(), memory: settings.memoryNewSessions },
    persona: settings.defaultPersona,
    modelId,
    createdAt: date,
    updatedAt: date,
  };
};

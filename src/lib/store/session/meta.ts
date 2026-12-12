import type { ModelId } from "@/lib/ai/models";
import { ExaTools } from "@/lib/ai/tools/exa";
import { READ_SHEET_TOOL_NAME } from "@/lib/ai/tools/sheets";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionGroups, SessionMeta } from "./types";

/**
 * The default group state for a new session. This is the single source of
 * truth for defaults; the tools builder only reads the stored map.
 *
 * A new session can read the web but cannot act on anything until the user
 * puts a folder or a tool in scope.
 */
export const defaultGroups = (): SessionGroups => ({
  tasks: false,
  plan: false,
  askUser: false,
  youtube: false,
  files: false,
  [READ_SHEET_TOOL_NAME]: false,
  [ExaTools.web]: true,
  [ExaTools.fetch]: true,
  [ExaTools.news]: false,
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
    groups: defaultGroups(),
    persona: settings.defaultPersona,
    modelId,
    createdAt: date,
    updatedAt: date,
  };
};

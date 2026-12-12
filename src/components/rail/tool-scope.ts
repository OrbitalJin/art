import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import type { SessionMeta } from "@/lib/store/session/types";

/** Groups the user has actually turned on, counting files only with a folder. */
export const enabledToolCount = (
  session: Pick<SessionMeta, "groups" | "folders">,
): number =>
  TOOL_GROUPS.filter((group) =>
    group.source === "files"
      ? Boolean(session.groups?.files && session.folders?.length)
      : session.groups?.[group.key] === true,
  ).length;

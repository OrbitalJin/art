import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import type { SessionMeta } from "@/lib/store/session/types";

/** Groups that are on: files count whenever at least one folder is connected. */
export const enabledToolCount = (
  session: Pick<SessionMeta, "groups" | "folders">,
): number =>
  TOOL_GROUPS.filter((group) =>
    group.source === "files"
      ? (session.folders?.length ?? 0) > 0
      : session.groups?.[group.key] === true,
  ).length;

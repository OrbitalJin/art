import { READ_SHEET_TOOL_NAME } from "@/lib/ai/tools/sheets";
import type { SessionMeta } from "./types";

/**
 * Groups whose presence means the session can act on the world rather than
 * only answer. Web search is deliberately absent: it reads, but a session with
 * nothing else in scope still behaves like chat.
 *
 * This is the only definition of "agent-ness" left in the app. There is no
 * session type: scope decides what the surface can do.
 */
const ACT_GROUP_KEYS = [
  "plan",
  "askUser",
  "youtube",
  "tasks",
  READ_SHEET_TOOL_NAME,
] as const;

export const sessionActs = (
  session: Pick<SessionMeta, "groups" | "folders">,
): boolean => {
  if (session.groups?.files && (session.folders?.length ?? 0) > 0) return true;
  return ACT_GROUP_KEYS.some((key) => session.groups?.[key] === true);
};


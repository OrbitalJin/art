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

/**
 * Whether a turn can act on the world. An on memory notebook is itself an
 * action: a bare chat with memory enabled must not be treated as a quick turn,
 * or capture would be silently dropped for every session without other tools.
 */
export const turnActs = (
  session: Pick<SessionMeta, "groups" | "folders">,
  memoryOn: boolean,
): boolean => memoryOn || sessionActs(session);

/**
 * The single derivation of whether a send is a quick turn. An explicit quick
 * marker always wins; otherwise a session acts when it has tools or memory.
 */
export const quickTurnFor = (
  explicitQuick: boolean,
  session: Pick<SessionMeta, "groups" | "folders">,
  memoryOn: boolean,
): boolean => explicitQuick || !turnActs(session, memoryOn);

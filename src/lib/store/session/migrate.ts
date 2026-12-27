import type { SessionMeta } from "./types";

/**
 * Bring a persisted session up to the current meta shape. Scope used to carry
 * retired fields (`type`, a stray `pendingApproval`, `persona`) and the session
 * memory switch used to live in `memoryEnabled`; hydration moves the switch
 * into the tool-group map and drops the legacy fields.
 */
export const migrateSessionMeta = (meta: SessionMeta): SessionMeta => {
  const next = { ...meta } as SessionMeta & {
    type?: unknown;
    persona?: unknown;
  };
  delete next.type;
  delete next.persona;
  next.pendingApproval = next.pendingApproval === true ? true : undefined;
  next.groups = {
    ...next.groups,
    // Undefined/true meant on before the group map existed; only an explicit
    // false was a private session.
    memory: next.groups?.memory ?? (next.memoryEnabled !== false),
  };
  delete next.memoryEnabled;
  return next;
};

import type { SessionMeta } from "./types";

export interface PersistedSessionIndex {
  sessions?: SessionMeta[];
  activeId?: string | null;
  dataVersion?: number;
}

/**
 * Pure migration for the persisted session index. Kept out of the store so it
 * can be run against fixtures without Tauri's store plugin.
 *
 * v1 → v2: Composio search tool ids become the search tool ids; retired groups
 *          (flights, hotels, maps, gmail, sheets) are dropped.
 * v2 → v3: chat and agent merged into one session type; `type` is dropped
 *          because scope (groups + folders) already describes what a session
 *          can do.
 * v3 → v4: native approvals added `pendingApproval`; keep only an explicit
 *          true so a stray value cannot raise the attention dot.
 */
export const migrateSessionIndex = (
  persisted: unknown,
  version: number,
): PersistedSessionIndex => {
  const state = persisted as PersistedSessionIndex;

  if (version < 2 && Array.isArray(state?.sessions)) {
    const remap: Record<string, string> = {
      COMPOSIO_SEARCH_WEB: "web_search",
      COMPOSIO_SEARCH_FETCH_URL_CONTENT: "fetch_page",
      COMPOSIO_SEARCH_NEWS: "news_search",
    };

    state.sessions = state.sessions.map((meta) => {
      if (!meta || typeof meta !== "object") return meta;
      const groups: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(meta.groups ?? {})) {
        const next = remap[key];
        if (next) {
          groups[next] = value;
        } else if (
          !key.startsWith("COMPOSIO_") &&
          key !== "gmail" &&
          key !== "googlesheets"
        ) {
          groups[key] = value;
        }
      }
      return { ...meta, groups };
    });
  }

  if (version < 3 && Array.isArray(state?.sessions)) {
    for (const meta of state.sessions) {
      if (meta && typeof meta === "object") {
        delete (meta as { type?: unknown }).type;
      }
    }
  }

  if (version < 4 && Array.isArray(state?.sessions)) {
    for (const meta of state.sessions) {
      if (
        meta &&
        typeof meta === "object" &&
        (meta as { pendingApproval?: unknown }).pendingApproval !== true
      ) {
        delete (meta as { pendingApproval?: unknown }).pendingApproval;
      }
    }
  }

  return state;
};

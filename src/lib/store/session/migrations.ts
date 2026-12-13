import type { SessionGroups, SessionMeta } from "./types";

export interface PersistedSessionIndex {
  sessions?: SessionMeta[];
  activeId?: string | null;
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
      const groups: SessionGroups = {};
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

  return state;
};

import { useEffect, useState } from "react";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { readSessionData } from "@/lib/store/session/adapter";

interface Usage {
  id: string;
  title: string;
  updatedAt: number;
}

const usageCache = new Map<string, Usage[]>();

/**
 * Sessions that attached this page. There is no reverse index yet, so the
 * first look reads the session files in small batches and remembers the
 * answer; Refresh re-scans after a send.
 */
export const usePageUsage = (pageId: string) => {
  const sessions = useSessionIndex((state) => state.sessions);
  const [items, setItems] = useState<Usage[] | null>(
    () => usageCache.get(pageId) ?? null,
  );
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (usageCache.has(pageId)) return;

    let cancelled = false;
    const metas = sessions.filter((meta) => !meta.readOnly);

    const scan = async () => {
      const hits: Usage[] = [];
      for (let index = 0; index < metas.length; index += 6) {
        const batch = metas.slice(index, index + 6);
        const found = await Promise.all(
          batch.map(async (meta): Promise<Usage | null> => {
            const cached = sessionDataStore.getState().cache[meta.id];
            const read = cached
              ? { data: cached }
              : await readSessionData(meta.id);
            const used = read?.data.messages.some((message) =>
              message.metadata?.refs?.some((ref) => ref.id === pageId),
            );
            return used
              ? {
                  id: meta.id,
                  title: meta.title,
                  updatedAt: meta.updatedAt,
                }
              : null;
          }),
        );
        if (cancelled) return;
        for (const hit of found) if (hit) hits.push(hit);
      }

      if (cancelled) return;
      const sorted = hits.sort((a, b) => b.updatedAt - a.updatedAt);
      usageCache.set(pageId, sorted);
      setItems(sorted);
    };

    void scan();
    return () => {
      cancelled = true;
    };
  }, [pageId, sessions, refreshKey]);

  const refresh = () => {
    usageCache.delete(pageId);
    setItems(null);
    setRefreshKey((value) => value + 1);
  };

  return { items, loading: items === null, refresh };
};

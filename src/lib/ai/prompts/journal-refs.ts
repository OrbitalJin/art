import type { JournalRef } from "@/lib/journal/ref";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { journalContentStore } from "@/lib/store/journal/content-store";

/** Read every referenced page's body, keyed by id, for prompt assembly. */
export const loadRefBodies = async (
  refs: JournalRef[],
): Promise<Map<string, string>> => {
  const ids = new Set(refs.map((ref) => ref.id));
  const bodies = new Map<string, string>();
  await Promise.all(
    [...ids].map(async (id) => {
      bodies.set(id, await journalContentStore.getState().ensure(id));
    }),
  );
  return bodies;
};

export const journalEntries = (
  refs: JournalRef[],
  bodies: Map<string, string>,
) =>
  refs.map((ref) => {
    const page = useJournalIndex.getState().getPage(ref.id);
    return {
      id: ref.id,
      title: page?.title ?? ref.title,
      content: bodies.get(ref.id) ?? "",
    };
  });

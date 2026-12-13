import { getVersion } from "@tauri-apps/api/app";
import { toast } from "sonner";
import { flushPageSaves } from "@/lib/editor/page-saves";
import { savePageMarkdown } from "@/lib/store/journal/commands";
import { journalContentStore } from "@/lib/store/journal/content-store";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { createPageMeta } from "@/lib/store/journal/meta";
import { WORKSPACES, type PageMeta, type Workspace } from "@/lib/store/journal/types";
import { dateStamp, saveJsonFile, slugify } from "./file";
import {
  asArray,
  asBoolean,
  asNumber,
  asString,
  isRecord,
  readEnvelope,
} from "./parse";

const PAGE_FORMAT = "art.page";

interface ImportedPage {
  id: string | null;
  title: string;
  tags: string[];
  workspace: Workspace | null;
  archived: boolean;
  pinned: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  content: string;
}

const readTags = (value: unknown): string[] =>
  asArray(value)
    .map(asString)
    .filter((tag): tag is string => tag !== null && tag.trim() !== "");

const readPage = (root: Record<string, unknown>): ImportedPage => {
  if (root.format === PAGE_FORMAT) {
    const data = root.data;
    if (!isRecord(data) || !isRecord(data.page) || typeof data.content !== "string") {
      throw new Error("That file is missing its page.");
    }
    const page = data.page;
    return {
      id: asString(page.id),
      title: asString(page.title) ?? "Imported page",
      tags: readTags(page.tags),
      workspace: asString(page.workspace) as Workspace | null,
      archived: asBoolean(page.archived),
      pinned: asBoolean(page.pinned),
      createdAt: asNumber(page.createdAt),
      updatedAt: asNumber(page.updatedAt),
      content: data.content,
    };
  }

  // Legacy export: the page object with `content` spliced in.
  if (typeof root.content === "string" && asString(root.title) !== null) {
    return {
      id: asString(root.id),
      title: asString(root.title) ?? "Imported page",
      tags: readTags(root.tags),
      workspace: asString(root.workspace) as Workspace | null,
      archived: asBoolean(root.archived),
      pinned: asBoolean(root.pinned),
      createdAt: asNumber(root.createdAt),
      updatedAt: asNumber(root.updatedAt),
      content: root.content,
    };
  }

  throw new Error("That file is not an Art page.");
};

export const exportPageFile = async (id: string): Promise<void> => {
  const page = useJournalIndex.getState().getPage(id);
  if (!page) throw new Error("Page not found.");

  flushPageSaves();
  const content = await journalContentStore.getState().ensure(id);
  const path = await saveJsonFile(
    `art-page-${slugify(page.title, "page")}-${dateStamp()}.json`,
    {
      format: PAGE_FORMAT,
      version: 1,
      exportedAt: new Date().toISOString(),
      appVersion: await getVersion().catch(() => null),
      data: { page, content },
    },
  );

  if (path) toast.success("Page exported");
};

/**
 * Add a page from an exported file. Keeps the page id when it is free, so a
 * backup restored onto a fresh install stays addressable; a clash becomes a
 * copy under a new id. Content is always recomputed from the body.
 */
export const importPageFile = async (
  text: string,
): Promise<{ id: string; title: string }> => {
  const imported = readPage(readEnvelope(text));
  const index = useJournalIndex.getState();

  const id =
    imported.id && !index.pages.some((page) => page.id === imported.id)
      ? imported.id
      : crypto.randomUUID();

  const workspace =
    imported.workspace && WORKSPACES.includes(imported.workspace)
      ? imported.workspace
      : index.currentWorkspace;

  const base = createPageMeta(workspace, imported.title.trim() || undefined);

  const meta: PageMeta = {
    ...base,
    id,
    tags: imported.tags,
    archived: imported.archived || undefined,
    pinned: imported.pinned || undefined,
    createdAt: Math.min(imported.createdAt ?? base.createdAt, Date.now()),
  };

  index.addPage(meta);
  savePageMarkdown(id, imported.content, meta.tags);

  return { id, title: meta.title };
};

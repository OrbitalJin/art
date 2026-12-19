import { toast } from "sonner";
import { memoryFileSchema, type MemoryItem } from "@/lib/memory";
import { memoryItems, useMemoryStore } from "@/lib/memory/store";
import { dateStamp, saveJsonFile } from "./file";
import { readEnvelope } from "./parse";

/** The on-disk shape of a memory export. Same shape as minted by MEM-01. */
export interface MemoryFile {
  version: 1;
  items: MemoryItem[];
}

/** Build and validate the export payload. */
export const memoryFileOf = (items: MemoryItem[]): MemoryFile =>
  memoryFileSchema.parse({ version: 1, items });

/**
 * Validate a memory file. Throws with a readable message for anything else,
 * before any store write happens.
 */
export const readMemoryFile = (text: string): MemoryFile => {
  const root = readEnvelope(text);
  const parsed = memoryFileSchema.safeParse(root);
  if (!parsed.success) {
    throw new Error("That file is not a valid Art memory file.");
  }
  return parsed.data;
};

/**
 * Export the notebook to a single JSON file.
 *
 * The file carries ids verbatim: transcripts store `memoryRefs` as raw ids, so
 * re-keying on export would break every receipt after a restore.
 */
export const exportMemoryFile = async (): Promise<void> => {
  const path = await saveJsonFile(
    `art-memory-${dateStamp()}.json`,
    memoryFileOf(memoryItems()),
  );

  if (path) toast.success("Memory exported");
};

/**
 * Replace the notebook from a validated file. Validation happens in full first,
 * so a bad item rejects the import without a partial write. ids are preserved.
 */
export const importMemoryFile = async (
  text: string,
): Promise<{ count: number }> => {
  const file = readMemoryFile(text);
  useMemoryStore.getState().replaceAll(file.items);
  return { count: file.items.length };
};

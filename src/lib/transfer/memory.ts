import { toast } from "sonner";
import { memoryFileSchema, type Shard } from "@/lib/memory";
import { shards, useMemoryStore } from "@/lib/memory/store";
import { dateStamp, saveJsonFile } from "./file";
import { readEnvelope } from "./parse";

/** The on-disk shape of a memory export. Same shape as minted by MEM-01. */
export interface MemoryFile {
  version: 1;
  items: Shard[];
}

/** Build and validate the export payload. */
export const memoryFileOf = (items: Shard[]): MemoryFile =>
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
 * Export the memory to a single JSON file.
 *
 * The file carries ids verbatim: transcripts and tool results carry raw shard
 * ids, so re-keying on export would break references after a restore.
 */
export const exportMemoryFile = async (): Promise<void> => {
  const path = await saveJsonFile(
    `art-memory-${dateStamp()}.json`,
    memoryFileOf(shards()),
  );

  if (path) toast.success("Memory exported");
};

/**
 * Replace the memory from a validated file. Validation happens in full first,
 * so a bad item rejects the import without a partial write. ids are preserved.
 */
export const importMemoryFile = async (
  text: string,
): Promise<{ count: number }> => {
  const file = readMemoryFile(text);
  useMemoryStore.getState().replaceAll(file.items);
  return { count: file.items.length };
};

import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { readTextFile, stat, writeTextFile } from "@tauri-apps/plugin-fs";

const MAX_IMPORT_BYTES = 100 * 1024 * 1024;

export interface PickedJson {
  path: string;
  text: string;
}

/** Save a JSON file to a path the user picks. Returns null when cancelled. */
export const saveJsonFile = async (
  name: string,
  value: unknown,
): Promise<string | null> => {
  const chosen = await saveDialog({
    title: "Export",
    defaultPath: name,
    filters: [{ name: "JSON", extensions: ["json"] }],
  });

  if (!chosen) return null;

  const path = chosen.toLowerCase().endsWith(".json")
    ? chosen
    : `${chosen}.json`;

  await writeTextFile(path, JSON.stringify(value, null, 2));
  return path;
};

/** Pick a JSON file and read it. Returns null when cancelled. */
export const pickJsonFile = async (): Promise<PickedJson | null> => {
  const chosen = await openDialog({
    multiple: false,
    directory: false,
    filters: [{ name: "JSON", extensions: ["json"] }],
  });

  if (typeof chosen !== "string") return null;

  const info = await stat(chosen);
  if (info.size > MAX_IMPORT_BYTES) {
    throw new Error("That file is too large to import.");
  }

  return { path: chosen, text: await readTextFile(chosen) };
};

/** A filename-safe stem for an export, e.g. `Weekly-review`. */
export const slugify = (value: string, fallback: string): string => {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || fallback;
};

/** `2026-12-13`, for filenames. */
export const dateStamp = (): string => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

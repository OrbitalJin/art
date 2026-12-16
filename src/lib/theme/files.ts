import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { open as openFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { slugify } from "./catalog";
import { exportThemeJson } from "./io";
import type { Theme } from "./types";

const MAX_THEME_BYTES = 1024 * 1024;

export interface ThemeSourceFile {
  text: string;
  name: string;
}

function baseName(path: string): string {
  const file = path.split(/[/\\]/).pop() ?? "theme";
  return file.replace(/\.[^.]+$/, "").replace(/\.art-theme$/i, "");
}

/** Open a theme JSON file and read it as text. Returns null when cancelled. */
export async function pickThemeFile(): Promise<ThemeSourceFile | null> {
  const path = await openDialog({
    multiple: false,
    directory: false,
    filters: [{ name: "Art theme", extensions: ["json"] }],
  });

  if (typeof path !== "string") return null;

  const file = await openFile(path, { read: true });
  try {
    const stat = await file.stat();
    if (stat.size > MAX_THEME_BYTES) {
      throw new Error("That theme file is larger than 1 MB.");
    }

    const buffer = new Uint8Array(stat.size);
    await file.read(buffer);

    return {
      text: new TextDecoder().decode(buffer),
      name: baseName(path),
    };
  } finally {
    await file.close();
  }
}

/** Save a theme as `<slug>.art-theme.json`. Returns false when cancelled. */
export async function exportThemeFile(theme: Theme): Promise<boolean> {
  const path = await saveDialog({
    defaultPath: `${slugify(theme.name) || "theme"}.art-theme.json`,
    filters: [{ name: "Art theme", extensions: ["json"] }],
  });

  if (!path) return false;

  await writeTextFile(path, exportThemeJson(theme));
  return true;
}

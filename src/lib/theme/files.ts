import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { open as openFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { exportThemeJson } from "./io";
import type { Theme } from "./types";

const MAX_THEME_BYTES = 1024 * 1024;

export interface ThemeSourceFile {
  text: string;
  name: string;
}

function baseName(path: string): string {
  const file = path.split(/[/\\]/).pop() ?? "theme";
  return file.replace(/\.[^.]+$/, "");
}

/** Open a theme file and read it as text. Returns null when cancelled. */
export async function pickThemeFile(): Promise<ThemeSourceFile | null> {
  const path = await openDialog({
    multiple: false,
    directory: false,
    filters: [{ name: "Theme", extensions: ["json", "css"] }],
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

/**
 * Save a theme as JSON. If the OS picker cannot write the chosen path (some
 * sandboxes restrict it), fall back to putting the JSON on the clipboard so
 * the theme can still be moved somewhere else.
 */
export async function exportThemeFile(
  theme: Theme,
): Promise<"saved" | "clipboard" | "cancelled"> {
  const path = await saveDialog({
    defaultPath: `${theme.id}.json`,
    filters: [{ name: "Art theme", extensions: ["json"] }],
  });

  if (!path) return "cancelled";

  const json = exportThemeJson(theme);

  try {
    await writeTextFile(path, json);
    return "saved";
  } catch {
    if (!navigator.clipboard) throw new Error("Could not write the file.");
    await navigator.clipboard.writeText(json);
    return "clipboard";
  }
}

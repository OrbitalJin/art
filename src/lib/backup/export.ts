import { getVersion } from "@tauri-apps/api/app";
import { appDataDir, downloadDir, join } from "@tauri-apps/api/path";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import {
  BaseDirectory,
  readDir,
  readFile,
  remove,
  writeFile,
  type DirEntry,
} from "@tauri-apps/plugin-fs";
import { zipSync } from "fflate";
import { flushPersistedWrites } from "@/lib/store/persisted-storage";
import { BACKUP_DIRS, BACKUP_FILES, SECRET_STATE_KEYS } from "./paths";

export interface BackupResult {
  path: string;
  bytes: number;
  files: number;
}

const readOptional = async (path: string): Promise<Uint8Array | null> => {
  try {
    return await readFile(path, { baseDir: BaseDirectory.AppData });
  } catch {
    return null;
  }
};

/** Walk an app-data directory, skipping symlinks and anything unreadable. */
const walk = async (
  dir: string,
  files: Record<string, Uint8Array>,
): Promise<void> => {
  let entries: DirEntry[];
  try {
    entries = await readDir(dir, { baseDir: BaseDirectory.AppData });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isSymlink) continue;
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory) {
      await walk(path, files);
    } else if (entry.isFile) {
      const bytes = await readOptional(path);
      if (bytes) files[path] = bytes;
    }
  }
};

/**
 * Drop whichever credential fields `settings.json` carries, leaving the rest
 * of the wrapper (and its version) intact so it still restores as-is.
 */
const stripSecrets = (text: string): string => {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return text;
  }

  for (const entry of Object.values(parsed)) {
    if (!entry || typeof entry !== "object") continue;
    const state = (entry as { state?: Record<string, unknown> }).state;
    if (!state) continue;
    for (const key of SECRET_STATE_KEYS) delete state[key];
  }

  return JSON.stringify(parsed);
};

const collect = async (includeKeys: boolean): Promise<Record<string, Uint8Array>> => {
  const files: Record<string, Uint8Array> = {};

  for (const path of BACKUP_FILES) {
    const bytes = await readOptional(path);
    if (!bytes) continue;
    if (!includeKeys && path === "settings.json") {
      files[path] = new TextEncoder().encode(
        stripSecrets(new TextDecoder().decode(bytes)),
      );
    } else {
      files[path] = bytes;
    }
  }

  for (const dir of BACKUP_DIRS) {
    await walk(dir, files);
  }

  return files;
};

const timestamp = (): string => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const isInside = (path: string, root: string): boolean => {
  const windows = /^[a-zA-Z]:[\\/]/.test(root) || root.includes("\\");
  const fold = (value: string) => {
    const slashed = value.replace(/\\/g, "/").replace(/\/+$/, "");
    return windows ? slashed.toLowerCase() : slashed;
  };
  const target = fold(path);
  const base = fold(root);
  return target === base || target.startsWith(`${base}/`);
};

const defaultSavePath = async (name: string): Promise<string> => {
  try {
    return await join(await downloadDir(), name);
  } catch {
    return name;
  }
};

/**
 * Zip the user's data to a location they pick. Returns null when the save
 * dialog is dismissed. The zip is written straight to the chosen path: the
 * dialog only grants access to that exact file, so no temp-then-rename.
 */
export const exportBackup = async (options: {
  includeKeys: boolean;
}): Promise<BackupResult | null> => {
  const name = `art-backup-${timestamp()}.zip`;
  const chosen = await saveDialog({
    title: "Save backup",
    defaultPath: await defaultSavePath(name),
    filters: [{ name: "Zip archive", extensions: ["zip"] }],
  });

  if (!chosen) return null;

  const dest = chosen.toLowerCase().endsWith(".zip") ? chosen : `${chosen}.zip`;

  if (isInside(dest, await appDataDir())) {
    throw new Error("Choose a folder outside Art's data directory.");
  }

  // Writes are debounced, so land every queued snapshot before reading disk.
  await flushPersistedWrites();

  const files = await collect(options.includeKeys);

  const appVersion = await getVersion().catch(() => "unknown");

  const manifest = {
    app: "Art",
    appVersion,
    createdAt: new Date().toISOString(),
    platform: navigator.platform || "unknown",
    files: Object.keys(files).sort(),
  };
  files["manifest.json"] = new TextEncoder().encode(
    JSON.stringify(manifest, null, 2),
  );

  const bytes = zipSync(files, { level: 6 });

  try {
    await writeFile(dest, bytes);
  } catch (error) {
    await remove(dest).catch(() => undefined);
    throw error;
  }

  return {
    path: dest,
    bytes: bytes.byteLength,
    files: Object.keys(files).length,
  };
};

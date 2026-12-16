/**
 * A one-time copy of the raw session files, taken before the first boot
 * migration.
 *
 * The migration retries a file that fails and does not advance the marker, so a
 * failed conversion is safe. A conversion that *succeeds* but drops information
 * is not: without the pre-upgrade bytes it cannot be undone. The destination's
 * existence is the marker, so a retried migration never overwrites the pristine
 * copy with a half-migrated one.
 */
export interface SessionBackupFs {
  exists: (path: string) => Promise<boolean>;
  list: (dir: string) => Promise<string[]>;
  mkdir: (dir: string) => Promise<void>;
  copy: (from: string, to: string) => Promise<void>;
}

/** Copy the files in `source` into `dest` once. False when nothing was copied. */
export const backupSessionFiles = async (
  fs: SessionBackupFs,
  source: string,
  dest: string,
): Promise<boolean> => {
  if (await fs.exists(dest)) return false;

  const files = await fs.list(source).catch(() => []);
  if (files.length === 0) return false;

  await fs.mkdir(dest);
  for (const name of files) {
    await fs.copy(`${source}/${name}`, `${dest}/${name}`);
  }
  return true;
};

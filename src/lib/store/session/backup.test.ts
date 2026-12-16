import { describe, expect, test } from "bun:test";
import { backupSessionFiles, type SessionBackupFs } from "./backup";

/** An in-memory filesystem: enough to prove the copy and its once-only gate. */
const memoryFs = (initial: Record<string, string> = {}) => {
  const dirs = new Set<string>();
  const files = new Map<string, string>(
    Object.entries(initial).map(([path, body]) => [
      path,
      body,
    ]),
  );
  const copies: string[] = [];

  const fs: SessionBackupFs = {
    exists: async (path) =>
      dirs.has(path) ||
      files.has(path) ||
      [...files.keys()].some((entry) => entry.startsWith(`${path}/`)),
    list: async (dir) => {
      const prefix = `${dir}/`;
      return [...files.keys()]
        .filter((path) => path.startsWith(prefix))
        .map((path) => path.slice(prefix.length))
        .filter((name) => !name.includes("/"));
    },
    mkdir: async (dir) => {
      dirs.add(dir);
    },
    copy: async (from, to) => {
      const body = files.get(from);
      if (body === undefined) throw new Error(`missing ${from}`);
      copies.push(from);
      files.set(to, body);
    },
  };

  return { fs, files, dirs, copies };
};

describe("backupSessionFiles", () => {
  test("copies every session file byte-for-byte", async () => {
    const raw = JSON.stringify({ data: { messages: [{ id: "u1" }] } });
    const { fs, files } = memoryFs({
      "app/sessions/a.json": raw,
      "app/sessions/index.json": "{}",
    });

    const copied = await backupSessionFiles(
      fs,
      "app/sessions",
      "app/sessions-backup",
    );

    expect(copied).toBe(true);
    expect(files.get("app/sessions-backup/a.json")).toBe(raw);
    expect(files.get("app/sessions-backup/index.json")).toBe("{}");
  });

  test("copies once: an existing backup is never overwritten", async () => {
    const { fs, files, copies } = memoryFs({
      "app/sessions/a.json": "v1",
      "app/sessions-backup/a.json": "pristine",
    });

    const copied = await backupSessionFiles(
      fs,
      "app/sessions",
      "app/sessions-backup",
    );

    expect(copied).toBe(false);
    expect(copies).toEqual([]);
    expect(files.get("app/sessions-backup/a.json")).toBe("pristine");
  });

  test("does nothing when there are no session files", async () => {
    const { fs, dirs } = memoryFs();

    const copied = await backupSessionFiles(
      fs,
      "app/sessions",
      "app/sessions-backup",
    );

    expect(copied).toBe(false);
    expect([...dirs]).toEqual([]);
  });
});

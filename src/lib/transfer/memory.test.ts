import { beforeEach, describe, expect, test } from "bun:test";
import { BACKUP_FILES } from "@/lib/backup/paths";
import { makeMemoryItem } from "@/lib/memory/schema";
import { useMemoryStore } from "@/lib/memory/store";
import type { MemoryItem } from "@/lib/memory/types";
import { importMemoryFile, memoryFileOf } from "./memory";

const NOW = 1_700_000_000_000;

const item = (id: string, statement: string): MemoryItem =>
  makeMemoryItem({ kind: "fact", statement }, { id, now: NOW });

const fileText = (items: unknown[]): string =>
  JSON.stringify({ version: 1, items });

const store = () => useMemoryStore.getState();

const reset = () =>
  useMemoryStore.setState({ items: [], hydrated: true, hydrationError: null });

describe("memory transfer", () => {
  beforeEach(reset);

  test("backup carries memory.json", () => {
    expect(BACKUP_FILES).toContain("memory.json");
  });

  test("export payload validates and round-trips through import with ids intact", async () => {
    const items = [item("M-01", "Lives in Kyoto."), item("M-42", "Prefers tea.")];

    const text = JSON.stringify(memoryFileOf(items));
    const result = await importMemoryFile(text);

    expect(result.count).toBe(2);
    expect(store().items.map((entry) => entry.id)).toEqual(["M-01", "M-42"]);
    expect(store().items.map((entry) => entry.statement)).toEqual([
      "Lives in Kyoto.",
      "Prefers tea.",
    ]);
  });

  test("rejects malformed JSON without touching the store", async () => {
    store().replaceAll([item("M-01", "Lives in Kyoto.")]);

    await expect(importMemoryFile("{ not json")).rejects.toThrow(
      "not valid JSON",
    );
    expect(store().items.map((entry) => entry.id)).toEqual(["M-01"]);
  });

  test("rejects a file with the wrong version without partial writes", async () => {
    store().replaceAll([item("M-01", "Lives in Kyoto.")]);

    await expect(
      importMemoryFile(JSON.stringify({ version: 2, items: [item("M-09", "New.")] })),
    ).rejects.toThrow("not a valid Art memory file");
    expect(store().items.map((entry) => entry.id)).toEqual(["M-01"]);
  });

  test("rejects one invalid item and writes none of the valid ones", async () => {
    store().replaceAll([item("M-01", "Lives in Kyoto.")]);

    const bad = { ...item("M-09", "Imported."), statement: "   " };
    await expect(
      importMemoryFile(fileText([item("M-08", "Valid."), bad])),
    ).rejects.toThrow("not a valid Art memory file");

    expect(store().items.map((entry) => entry.id)).toEqual(["M-01"]);
    expect(store().items[0].statement).toBe("Lives in Kyoto.");
  });

  test("accepts an empty notebook so clear/import stays consistent", async () => {
    store().replaceAll([item("M-01", "Lives in Kyoto.")]);

    const result = await importMemoryFile(fileText([]));

    expect(result.count).toBe(0);
    expect(store().items).toEqual([]);
  });
});

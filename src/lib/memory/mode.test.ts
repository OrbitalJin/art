import { describe, expect, test } from "bun:test";
import {
  memoryActive,
  memoryOn,
  memoryPermissions,
  memoryToolNames,
  sessionMemoryEnabled,
  toolAllowedByMemory,
} from "./mode";
import type { AccessMode } from "@/lib/store/session/types";
import type { MemoryMode } from "./types";

interface Row {
  name: string;
  mode: MemoryMode;
  sessionEnabled?: boolean;
  accessMode?: AccessMode;
  quick?: boolean;
  prompt: boolean;
  reads: boolean;
  writes: boolean;
  captureStatus: "active" | "pending";
}

const rows: Row[] = [
  {
    name: "off has no memory at all",
    mode: "off",
    prompt: false,
    reads: false,
    writes: false,
    captureStatus: "active",
  },
  {
    name: "session off has no memory at all",
    mode: "auto",
    sessionEnabled: false,
    prompt: false,
    reads: false,
    writes: false,
    captureStatus: "active",
  },
  {
    name: "auto in autonomous reads and writes",
    mode: "auto",
    accessMode: "autonomous",
    prompt: true,
    reads: true,
    writes: true,
    captureStatus: "active",
  },
  {
    name: "ask captures pending",
    mode: "ask",
    accessMode: "autonomous",
    prompt: true,
    reads: true,
    writes: true,
    captureStatus: "pending",
  },
  {
    name: "readonly keeps reads and hides writes",
    mode: "auto",
    accessMode: "readonly",
    prompt: true,
    reads: true,
    writes: false,
    captureStatus: "active",
  },
  {
    name: "quick keeps reads and hides writes",
    mode: "auto",
    accessMode: "autonomous",
    quick: true,
    prompt: true,
    reads: true,
    writes: false,
    captureStatus: "active",
  },
  {
    name: "quick ask still reports pending",
    mode: "ask",
    quick: true,
    prompt: true,
    reads: true,
    writes: false,
    captureStatus: "pending",
  },
];

describe("memoryPermissions", () => {
  for (const row of rows) {
    test(row.name, () => {
      const permissions = memoryPermissions({
        mode: row.mode,
        sessionEnabled: row.sessionEnabled,
        accessMode: row.accessMode,
        quick: row.quick,
      });
      expect(permissions).toEqual({
        enabled: row.prompt,
        prompt: row.prompt,
        reads: row.reads,
        writes: row.writes,
        captureStatus: row.captureStatus,
      });
    });
  }

  test("a session defaults to enabled", () => {
    expect(memoryPermissions({ mode: "auto" }).enabled).toBe(true);
  });
});

describe("sessionMemoryEnabled", () => {
  test("the group map wins over the legacy flag", () => {
    expect(
      sessionMemoryEnabled({ groups: { memory: true }, memoryEnabled: false }),
    ).toBe(true);
    expect(
      sessionMemoryEnabled({ groups: { memory: false }, memoryEnabled: true }),
    ).toBe(false);
  });

  test("a legacy flag still decides before migration", () => {
    expect(sessionMemoryEnabled({ groups: {}, memoryEnabled: false })).toBe(
      false,
    );
    expect(sessionMemoryEnabled({ groups: {}, memoryEnabled: true })).toBe(
      true,
    );
  });

  test("an untouched session falls back, defaulting to on", () => {
    expect(sessionMemoryEnabled({ groups: {} })).toBe(true);
    expect(sessionMemoryEnabled({ groups: {} }, false)).toBe(false);
    expect(sessionMemoryEnabled(undefined, false)).toBe(false);
  });
});

describe("memoryActive", () => {
  test("combines the global mode with the session switch", () => {
    expect(memoryActive({ groups: { memory: true } }, "off")).toBe(false);
    expect(memoryActive({ groups: { memory: false } }, "auto")).toBe(false);
    expect(memoryActive({ groups: { memory: true } }, "auto")).toBe(true);
    expect(memoryActive({ groups: { memory: true } }, "ask")).toBe(true);
  });

  test("agrees with memoryOn", () => {
    expect(memoryActive({ groups: { memory: true } }, "auto")).toBe(
      memoryOn("auto", true),
    );
  });
});

describe("memoryToolNames", () => {
  test("splits the five active tools into reads and writes", () => {
    expect([...memoryToolNames.read].sort()).toEqual([
      "memory_read",
      "memory_search",
      "shard_read",
      "shard_search",
    ]);
    expect([...memoryToolNames.write].sort()).toEqual([
      "memory_forget",
      "memory_save",
      "memory_update",
      "shard_forget",
      "shard_save",
      "shard_update",
    ]);
  });
});

describe("toolAllowedByMemory", () => {
  test("gates each tool by the matrix", () => {
    const readonly = memoryPermissions({ mode: "auto", accessMode: "readonly" });
    expect(toolAllowedByMemory("shard_search", readonly)).toBe(true);
    expect(toolAllowedByMemory("shard_read", readonly)).toBe(true);
    expect(toolAllowedByMemory("shard_save", readonly)).toBe(false);
    expect(toolAllowedByMemory("shard_forget", readonly)).toBe(false);
    // Retired names still obey the same gate for a pending approval.
    expect(toolAllowedByMemory("memory_search", readonly)).toBe(true);
    expect(toolAllowedByMemory("memory_save", readonly)).toBe(false);
  });

  test("off allows nothing", () => {
    const off = memoryPermissions({ mode: "off" });
    expect(toolAllowedByMemory("shard_search", off)).toBe(false);
    expect(toolAllowedByMemory("shard_save", off)).toBe(false);
    expect(toolAllowedByMemory("memory_search", off)).toBe(false);
  });

  test("non-memory tools are unaffected", () => {
    const off = memoryPermissions({ mode: "off" });
    expect(toolAllowedByMemory("search_web", off)).toBe(true);
  });
});

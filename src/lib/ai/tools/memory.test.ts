import { beforeEach, describe, expect, test } from "bun:test";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useMemoryStore } from "@/lib/memory/store";
import {
  MEMORY_FORGET_TOOL_NAME,
  MEMORY_READ_TOOL_NAME,
  MEMORY_SAVE_TOOL_NAME,
  MEMORY_SEARCH_TOOL_NAME,
  MEMORY_UPDATE_TOOL_NAME,
  memoryTools,
} from "./memory";

const NOW = 1_700_000_000_000;

type Runner = (input: unknown) => Promise<unknown>;

const tool = (name: string): Runner => {
  const entry = memoryTools()[name] as {
    execute?: (input: unknown, options: never) => Promise<unknown>;
  };
  if (!entry?.execute) throw new Error(`missing tool ${name}`);
  return (input) => entry.execute!(input, {} as never);
};

const save = (input: Record<string, unknown>) =>
  tool(MEMORY_SAVE_TOOL_NAME)(input) as Promise<{
    ok: boolean;
    item?: { id: string; status: string };
    status?: string;
    error?: string;
  }>;

const reset = () => {
  useMemoryStore.setState({ items: [], hydrated: true, hydrationError: null });
  useSettingsStore.setState({ memoryMode: "auto" });
};

describe("memory tools", () => {
  beforeEach(reset);

  test("each tool is registered with a title and schema", () => {
    const tools = memoryTools();

    expect(Object.keys(tools).sort()).toEqual([
      MEMORY_FORGET_TOOL_NAME,
      MEMORY_READ_TOOL_NAME,
      MEMORY_SAVE_TOOL_NAME,
      MEMORY_SEARCH_TOOL_NAME,
      MEMORY_UPDATE_TOOL_NAME,
    ]);
    for (const entry of Object.values(tools)) {
      expect((entry as { description?: string }).description).toBeTruthy();
    }
  });

  test("memory_save in auto stores an active item", async () => {
    const result = await save({
      kind: "fact",
      statement: "Lives in Kyoto.",
      tags: ["home"],
    });

    expect(result).toMatchObject({ ok: true, status: "active" });
    expect(useMemoryStore.getState().items).toHaveLength(1);
    expect(useMemoryStore.getState().items[0]).toMatchObject({
      kind: "fact",
      statement: "Lives in Kyoto.",
      status: "active",
      tags: ["home"],
    });
  });

  test("memory_save in ask stores a pending item", async () => {
    useSettingsStore.setState({ memoryMode: "ask" });

    const result = await save({ kind: "fact", statement: "Lives in Kyoto." });

    expect(result).toMatchObject({ ok: true, status: "pending" });
    expect(useMemoryStore.getState().selectors.pending()).toHaveLength(1);
    expect(useMemoryStore.getState().selectors.active()).toHaveLength(0);
  });

  test("a sensitive statement becomes pending even in auto", async () => {
    const result = await save({
      kind: "fact",
      statement: "Is seeing a therapist for anxiety.",
    });

    expect(result).toMatchObject({ ok: true, status: "pending" });
  });

  test("a secret is rejected with a readable error and stores nothing", async () => {
    const result = await save({
      kind: "fact",
      statement: "My key is sk-abcdefghijklmnopqrstuvwxyz",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("secret");
    expect(useMemoryStore.getState().items).toEqual([]);
  });

  test("memory_search finds stored items by text and kind", async () => {
    await save({ kind: "fact", statement: "Lives in Kyoto." });
    await save({ kind: "preference", statement: "Prefers tea." });

    const byText = (await tool(MEMORY_SEARCH_TOOL_NAME)({
      query: "kyoto",
    })) as { items: Array<{ statement: string }>; count: number };
    expect(byText.count).toBe(1);
    expect(byText.items[0].statement).toBe("Lives in Kyoto.");

    const byKind = (await tool(MEMORY_SEARCH_TOOL_NAME)({
      kind: "preference",
    })) as { count: number };
    expect(byKind.count).toBe(1);
  });

  test("memory_search honours the limit", async () => {
    for (const statement of ["Lives in Kyoto.", "Lives in Osaka.", "Lives in Nara."]) {
      await save({ kind: "fact", statement, subject: statement });
    }

    const result = (await tool(MEMORY_SEARCH_TOOL_NAME)({
      limit: 2,
    })) as { items: unknown[]; count: number };

    expect(result.count).toBe(2);
    expect(result.items).toHaveLength(2);
  });

  test("memory_read returns one item by id and reports a miss", async () => {
    const created = await save({ kind: "fact", statement: "Lives in Kyoto." });

    const found = (await tool(MEMORY_READ_TOOL_NAME)({
      id: created.item!.id,
    })) as { found: boolean; item?: { statement: string } };
    expect(found.found).toBe(true);
    expect(found.item?.statement).toBe("Lives in Kyoto.");

    const missing = (await tool(MEMORY_READ_TOOL_NAME)({
      id: "M-99",
    })) as { found: boolean };
    expect(missing.found).toBe(false);
  });

  test("memory_update edits in place", async () => {
    const created = await save({ kind: "fact", statement: "Lives in Kyoto." });

    const result = (await tool(MEMORY_UPDATE_TOOL_NAME)({
      id: created.item!.id,
      statement: "Lives in Osaka.",
    })) as { ok: boolean; item?: { statement: string } };

    expect(result.ok).toBe(true);
    expect(result.item?.statement).toBe("Lives in Osaka.");
    expect(useMemoryStore.getState().items).toHaveLength(1);
  });

  test("memory_forget removes the item and returns it for undo", async () => {
    const created = await save({ kind: "fact", statement: "Lives in Kyoto." });

    const result = (await tool(MEMORY_FORGET_TOOL_NAME)({
      id: created.item!.id,
    })) as { ok: boolean; item?: { id: string; statement: string } };

    expect(result.ok).toBe(true);
    expect(result.item?.statement).toBe("Lives in Kyoto.");
    expect(useMemoryStore.getState().items).toEqual([]);
  });

  test("memory_forget is always approved first", () => {
    const forget = memoryTools()[MEMORY_FORGET_TOOL_NAME] as {
      needsApproval?: boolean;
      mutates?: boolean;
    };

    expect(forget.needsApproval).toBe(true);
    expect(forget.mutates).toBe(true);
  });

  test("unknown forget ids fail without changing the store", async () => {
    const result = (await tool(MEMORY_FORGET_TOOL_NAME)({
      id: "M-99",
    })) as { ok: boolean; error?: string };

    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    expect(useMemoryStore.getState().items).toEqual([]);
  });

  test("saves in off mode are refused", async () => {
    useSettingsStore.setState({ memoryMode: "off" });

    const result = await save({ kind: "fact", statement: "Lives in Kyoto." });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("off");
    expect(useMemoryStore.getState().items).toEqual([]);
  });
});

import { describe, expect, test } from "bun:test";
import { TOOL_GROUPS } from "./tool-groups";

describe("TOOL_GROUPS", () => {
  test("memory is a first-party local group", () => {
    const memory = TOOL_GROUPS.find((group) => group.key === "memory");
    expect(memory).toMatchObject({
      label: "Memory",
      description: "Recall & save shards",
      source: "local",
    });
  });

  test("every group key is unique", () => {
    const keys = TOOL_GROUPS.map((group) => group.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

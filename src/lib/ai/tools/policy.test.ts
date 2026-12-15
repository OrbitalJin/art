import { describe, expect, test } from "bun:test";
import type { ToolSet } from "ai";
import { applyPolicy, approvalPolicy } from "./policy";

const tools = {
  read_file: { execute: async () => ({}) },
  write_file: { execute: async () => ({}), mutates: true },
} as unknown as ToolSet;

describe("tool policy", () => {
  test("read-only keeps only non-mutating tools", () => {
    expect(Object.keys(applyPolicy(tools, "readonly"))).toEqual(["read_file"]);
  });

  test("confirm keeps writes and marks them for user approval", () => {
    const kept = applyPolicy(tools, "confirm");
    expect(Object.keys(kept)).toEqual(["read_file", "write_file"]);
    expect(approvalPolicy(kept, "confirm")).toEqual({
      write_file: "user-approval",
    });
  });

  test("autonomous keeps writes without an approval map", () => {
    const kept = applyPolicy(tools, "autonomous");
    expect(Object.keys(kept)).toEqual(["read_file", "write_file"]);
    expect(approvalPolicy(kept, "autonomous")).toBeUndefined();
  });

  test("read-only has no approval map", () => {
    expect(approvalPolicy(applyPolicy(tools, "readonly"), "readonly")).toBeUndefined();
  });
});

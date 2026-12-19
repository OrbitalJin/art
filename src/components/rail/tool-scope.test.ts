import { describe, expect, test } from "bun:test";
import { enabledToolCount } from "./tool-scope";

describe("enabledToolCount", () => {
  test("memory is a real switchable toolkit and counts when on", () => {
    expect(enabledToolCount({ groups: { memory: true } })).toBe(1);
    expect(enabledToolCount({ groups: { memory: false } })).toBe(0);
  });

  test("files still need a folder to count", () => {
    expect(enabledToolCount({ groups: { files: true }, folders: [] })).toBe(0);
    expect(
      enabledToolCount({
        groups: { files: true },
        folders: [{ id: "f", name: "f", path: "/f" }],
      }),
    ).toBe(1);
  });
});

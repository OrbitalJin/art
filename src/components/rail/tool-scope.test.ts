import { describe, expect, test } from "bun:test";
import { enabledToolCount } from "./tool-scope";

describe("enabledToolCount", () => {
  test("memory is a real switchable toolkit and counts when on", () => {
    expect(enabledToolCount({ groups: { memory: true } })).toBe(1);
    expect(enabledToolCount({ groups: { memory: false } })).toBe(0);
  });

  test("files count automatically with any connected folder", () => {
    expect(enabledToolCount({ groups: { files: true }, folders: [] })).toBe(0);
    const folders = [{ id: "f", name: "f", path: "/f" }];
    expect(enabledToolCount({ groups: {}, folders })).toBe(1);
    expect(enabledToolCount({ groups: { files: false }, folders })).toBe(1);
  });
});

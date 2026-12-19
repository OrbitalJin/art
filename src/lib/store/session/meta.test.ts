import { afterEach, describe, expect, test } from "bun:test";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { createMeta, defaultGroups } from "./meta";

const initial = useSettingsStore.getState().memoryNewSessions;

afterEach(() => {
  useSettingsStore.setState({ memoryNewSessions: initial });
});

describe("defaultGroups", () => {
  test("memory has a group slot even though the default is session-driven", () => {
    expect(defaultGroups()).toHaveProperty("memory", false);
  });
});

describe("createMeta", () => {
  test("a new session turns memory on when settings allow it", () => {
    useSettingsStore.setState({ memoryNewSessions: true });
    const meta = createMeta({});
    expect(meta.groups.memory).toBe(true);
    expect("memoryEnabled" in meta).toBe(false);
  });

  test("a new session starts private when settings say so", () => {
    useSettingsStore.setState({ memoryNewSessions: false });
    const meta = createMeta({});
    expect(meta.groups.memory).toBe(false);
    expect("memoryEnabled" in meta).toBe(false);
  });
});

import { beforeEach, describe, expect, test } from "bun:test";
import type { ToolSet } from "ai";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import {
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import { PLAN_TOOL_NAME } from "@/lib/ai/tools/plan";
import { CREATE_TASKS_TOOL_NAME } from "@/lib/ai/tools/tasks";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { presetFor } from "./presets";

const profiles = {
  user: { name: "Cath", occupation: "", languages: "", goals: "", about: "" },
  agent: {
    personality: "",
    communicationStyle: "",
    background: "",
    quirks: "",
  },
};

const session = (overrides: Partial<SessionMeta> = {}): SessionMeta => ({
  id: "preset-seam",
  title: "Preset seam",
  accessMode: "autonomous",
  groups: {},
  modelId: "model-1",
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
});

const scoped = (accessMode: SessionMeta["accessMode"]): SessionMeta =>
  session({
    accessMode,
    folders: [{ id: "root", name: "root", path: "/home/root" }],
    groups: {
      plan: true,
      askUser: true,
      tasks: true,
      youtube: true,
      read_sheet: true,
    },
  });

const presetForSession = (meta: SessionMeta) =>
  presetFor({ session: meta, profiles, web: true });

const names = (tools: ToolSet): string[] => Object.keys(tools).sort();

const shardNames = (tools: ToolSet): string[] =>
  names(tools).filter((name) => name.startsWith("shard_"));

describe("session presets", () => {
  beforeEach(() => {
    useSessionIndex.setState({ sessions: [] });
    useSettingsStore.setState({
      keys: null,
      memoryMode: "auto",
      memoryNewSessions: true,
    });
  });

  test("an unscoped session answers with the always-on tools", async () => {
    const preset = await presetForSession(session());

    expect(preset.instructions).toContain(
      "You can converse, search the web, and render nutrition cards.",
    );
    expect(preset.instructions).not.toContain(
      "You have tools and can take real actions.",
    );
    expect(preset.instructions).not.toContain("You are in read-only mode.");
    expect(names(preset.tools)).toEqual(
      expect.arrayContaining([
        "web_search",
        "journal_read",
        "shard_search",
        "shard_read",
        "shard_save",
      ]),
    );
    expect(preset.tools[PLAN_TOOL_NAME]).toBeUndefined();
    expect(preset.tools[ASK_USER_TOOL_NAME]).toBeUndefined();
  });

  test("a read-only session drops writes, plan, ask-user, done, and memory writes", async () => {
    const preset = await presetForSession(scoped("readonly"));

    expect(preset.instructions).toContain(
      "You can converse, search the web, and render nutrition cards.",
    );
    expect(preset.instructions).not.toContain(
      "You have tools and can take real actions.",
    );
    expect(preset.instructions).toContain(
      "You are in read-only mode. You can read, search, and ask questions, " +
        "but you cannot create, edit, or delete anything.",
    );
    expect(preset.tools.read_file).toBeDefined();
    expect(preset.tools.journal_read).toBeDefined();
    expect(shardNames(preset.tools)).toEqual(
      [SHARD_READ_TOOL_NAME, SHARD_SEARCH_TOOL_NAME].sort(),
    );
    for (const dropped of [
      "write_file",
      "edit_file",
      CREATE_TASKS_TOOL_NAME,
      PLAN_TOOL_NAME,
      ASK_USER_TOOL_NAME,
      DONE_TOOL_NAME,
      SHARD_SAVE_TOOL_NAME,
      SHARD_UPDATE_TOOL_NAME,
      SHARD_FORGET_TOOL_NAME,
    ]) {
      expect(preset.tools[dropped]).toBeUndefined();
    }
    expect(preset.toolApproval).toBeUndefined();
    expect(preset.instructions).not.toContain("Only capture durable facts");
  });

  test("a confirm session keeps writes and gates them with approvals", async () => {
    const preset = await presetForSession(scoped("confirm"));

    expect(preset.instructions).toContain(
      "You have tools and can take real actions.",
    );
    expect(preset.instructions).toContain(
      "Write actions (creating, editing, and deleting) require the user's " +
        "explicit approval and will pause for it.",
    );
    expect(preset.tools[PLAN_TOOL_NAME]).toBeDefined();
    expect(preset.tools[ASK_USER_TOOL_NAME]).toBeDefined();
    expect(preset.tools[DONE_TOOL_NAME]).toBeDefined();
    expect(preset.tools.write_file).toBeDefined();
    expect(preset.tools[SHARD_SAVE_TOOL_NAME]).toBeDefined();
    expect(preset.toolApproval).toMatchObject({
      write_file: "user-approval",
      [SHARD_SAVE_TOOL_NAME]: "user-approval",
      [CREATE_TASKS_TOOL_NAME]: "user-approval",
    });
    expect(preset.toolApproval?.[SHARD_SEARCH_TOOL_NAME]).toBeUndefined();
  });

  test("memory reads and writes follow access mode", async () => {
    const autonomous = await presetForSession(
      session({ accessMode: "autonomous" }),
    );
    expect(shardNames(autonomous.tools)).toEqual(
      [
        SHARD_FORGET_TOOL_NAME,
        SHARD_READ_TOOL_NAME,
        SHARD_SAVE_TOOL_NAME,
        SHARD_SEARCH_TOOL_NAME,
        SHARD_UPDATE_TOOL_NAME,
      ].sort(),
    );
    expect(autonomous.instructions).toContain("Only capture durable facts");
    expect(autonomous.toolApproval).toBeUndefined();

    const readonly = await presetForSession(session({ accessMode: "readonly" }));
    expect(shardNames(readonly.tools)).toEqual(
      [SHARD_READ_TOOL_NAME, SHARD_SEARCH_TOOL_NAME].sort(),
    );
    expect(readonly.instructions).not.toContain("Only capture durable facts");
  });
});

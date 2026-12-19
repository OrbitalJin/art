import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { detectToolDrift, fingerprintTools, type ToolSet } from "ai";
import { DEFAULT_PERSONA } from "@/lib/ai/prompts/personas";
import type { SessionMeta } from "@/lib/store/session/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import {
  LEGACY_MEMORY_FORGET_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  LEGACY_MEMORY_UPDATE_TOOL_NAME,
} from "../tools/memory";
import { toolsFor } from "../tools/tools";
import { CHAT_TOOLS } from "./chat-tools";

const LEGACY_MEMORY_NAMES = new Set([
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  LEGACY_MEMORY_UPDATE_TOOL_NAME,
  LEGACY_MEMORY_FORGET_TOOL_NAME,
]);

/** The historical aliases are validation-only; the per-turn map holds active names. */
const activeOnly = (tools: ToolSet): ToolSet =>
  Object.fromEntries(
    Object.entries(tools).filter(([name]) => !LEGACY_MEMORY_NAMES.has(name)),
  ) as ToolSet;

/**
 * A session with every group on, one connected folder, and a normal (non-quick)
 * turn, so the per-turn map holds every tool the broad map knows.
 */
const fullyEnabled = (id: string): SessionMeta => ({
  id,
  title: "Everything on",
  memoryEnabled: true,
  accessMode: "autonomous",
  folders: [{ id: `${id}-root`, name: "alpha", path: "/home/alpha" }],
  groups: {
    plan: true,
    files: true,
    tasks: true,
    askUser: true,
    youtube: true,
    read_sheet: true,
  },
  modelId: "model-1",
  persona: DEFAULT_PERSONA,
  createdAt: 0,
  updatedAt: 0,
});

/** The same session with its one folder renamed, nothing else moved. */
const renamedFolder = (session: SessionMeta, name: string): SessionMeta => ({
  ...session,
  folders: (session.folders ?? []).map((folder) => ({ ...folder, name })),
});

/** The per-turn map with the USDA key configured, so macros are in it too. */
const turnFingerprints = (session: SessionMeta) =>
  toolsFor(session, false, true).then(fingerprintTools);

/** Everything the SDK reads when it validates and converts history: no text. */
const withoutDescriptions = (tools: ToolSet): ToolSet =>
  Object.fromEntries(
    Object.entries(tools).map(([name, tool]) => [
      name,
      { ...tool, description: undefined },
    ]),
  ) as ToolSet;

type Drift = ReturnType<typeof detectToolDrift>;

const report = ({ added, removed, changed }: Drift): string =>
  [
    added.length
      ? `in CHAT_TOOLS only (missing from the per-turn map): ${added.join(", ")}`
      : "",
    removed.length
      ? `missing from CHAT_TOOLS (present in the per-turn map): ${removed.join(", ")}`
      : "",
    changed.length ? `changed: ${changed.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

/**
 * The tools whose descriptions interpolate the connected folder list, derived
 * rather than listed: renaming the one folder moves exactly those descriptions
 * and nothing else, because every other input to the map is held fixed.
 */
const folderScoped = async (): Promise<string[]> => {
  const session = fullyEnabled("drift-scope");
  const [alpha, beta] = await Promise.all([
    turnFingerprints(session),
    turnFingerprints(renamedFolder(session, "beta")),
  ]);

  return Object.keys(alpha).filter((name) => alpha[name] !== beta[name]);
};

let scoped: string[] = [];

beforeAll(async () => {
  useSettingsStore.setState({
    keys: { gateway: "t", exa: "t", usda: "t" },
    memoryMode: "auto",
    memoryNewSessions: true,
  });
  scoped = await folderScoped();
});

afterAll(() => {
  useSettingsStore.setState({ keys: null });
});

describe("CHAT_TOOLS", () => {
  test("names, schemas, and titles match the fully-enabled per-turn map", async () => {
    const broad = await fingerprintTools(
      withoutDescriptions(activeOnly(CHAT_TOOLS)),
    );
    const enabled = await fingerprintTools(
      withoutDescriptions(
        await toolsFor(fullyEnabled("drift-shape"), false, true),
      ),
    );

    expect(report(detectToolDrift(broad, enabled))).toBe("");
  });

  test("retired memory_* names stay registered as inert descriptors", () => {
    for (const name of LEGACY_MEMORY_NAMES) {
      const entry = CHAT_TOOLS[name] as { execute?: unknown } | undefined;
      expect(entry).toBeDefined();
      expect(entry?.execute).toBeUndefined();
    }
  });

  test("the folder-list tolerance is not empty", () => {
    // A tolerance nobody needs is a hole: an empty set would mean the check
    // below compares nothing.
    expect(scoped).not.toEqual([]);
  });

  test("descriptions match the per-turn map, folder list aside", async () => {
    const [broad, enabled] = await Promise.all([
      fingerprintTools(activeOnly(CHAT_TOOLS)),
      turnFingerprints(fullyEnabled("drift-desc")),
    ]);
    const drift = detectToolDrift(broad, enabled);

    // Names and schemas are compared above; here only descriptions can differ.
    expect(report({ ...drift, changed: [] })).toBe("");
    // Every differing description belongs to a tool that a folder rename moves,
    // and a folder rename moves nothing else, so the tolerance is exactly that
    // set. A tool whose description depends on any other part of the session
    // therefore fails, and so does a description that diverges between the two
    // maps on a tool the tolerance cannot explain.
    expect([...drift.changed].sort()).toEqual([...scoped].sort());
  });
});

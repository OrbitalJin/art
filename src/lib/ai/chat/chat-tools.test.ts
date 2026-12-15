import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { detectToolDrift, fingerprintTools, type ToolSet } from "ai";
import { DEFAULT_PERSONA } from "@/lib/ai/prompts/personas";
import type { SessionMeta } from "@/lib/store/session/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { toolsFor } from "../tools/tools";
import { CHAT_TOOLS } from "./chat-tools";

/**
 * A session with every group on, a connected folder, and a normal (non-quick)
 * turn, so the per-turn map holds every tool the broad map knows. The folder
 * name is a parameter because the file tools name their connected folders in
 * their descriptions.
 */
const fullyEnabled = (id: string, folder: string): SessionMeta => ({
  id,
  title: "Everything on",
  accessMode: "autonomous",
  folders: [{ id: `${id}-root`, name: folder, path: `/home/${folder}` }],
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

/** The per-turn map with the USDA key configured, so macros are in it too. */
const turnMap = (id: string, folder: string): Promise<ToolSet> =>
  toolsFor(fullyEnabled(id, folder), false, true);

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

beforeAll(() => {
  useSettingsStore.setState({ keys: { gateway: "t", exa: "t", usda: "t" } });
});

afterAll(() => {
  useSettingsStore.setState({ keys: null });
});

describe("CHAT_TOOLS", () => {
  test("names, schemas, and titles match the fully-enabled per-turn map", async () => {
    const broad = await fingerprintTools(withoutDescriptions(CHAT_TOOLS));
    const enabled = await fingerprintTools(
      withoutDescriptions(await turnMap("drift-shape", "alpha")),
    );

    expect(report(detectToolDrift(broad, enabled))).toBe("");
  });

  test("descriptions match the fully-enabled per-turn map", async () => {
    const [broad, enabled, other] = await Promise.all([
      fingerprintTools(CHAT_TOOLS),
      turnMap("drift-a", "alpha").then(fingerprintTools),
      turnMap("drift-b", "beta").then(fingerprintTools),
    ]);

    // The file tools interpolate the connected folder list into their
    // descriptions, so a broad map built from placeholder roots can never match
    // a real turn on those. Tools whose definition moves with the session are
    // exactly the ones to leave out of a text comparison.
    const sessionScoped = new Set(
      Object.keys(enabled).filter((name) => enabled[name] !== other[name]),
    );
    const drift = detectToolDrift(broad, enabled);

    expect(
      report({
        ...drift,
        changed: drift.changed.filter((name) => !sessionScoped.has(name)),
      }),
    ).toBe("");
  });
});

import { describe, expect, test } from "bun:test";
import type { SessionMeta } from "./types";
import { migrateSessionIndex } from "./migrations";

const meta = (overrides: Record<string, unknown> = {}): SessionMeta =>
  ({
    id: "s1",
    title: "Session",
    accessMode: "confirm",
    groups: {},
    modelId: "model-1",
    persona: "assistant",
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }) as unknown as SessionMeta;

describe("session index migration", () => {
  test("v1 remaps legacy tool groups and drops retired ones", () => {
    const state = migrateSessionIndex(
      {
        sessions: [
          meta({
            groups: {
              COMPOSIO_SEARCH_WEB: true,
              gmail: true,
              files: true,
            },
          }),
        ],
        activeId: "s1",
      },
      1,
    );

    expect(state.sessions?.[0].groups).toEqual({
      web_search: true,
      files: true,
    });
  });

  test("v2 drops the merged session type", () => {
    const state = migrateSessionIndex(
      {
        sessions: [meta({ type: "chat" })],
      },
      2,
    );

    expect(state.sessions?.[0]).not.toHaveProperty("type");
  });

  test("v3 keeps an explicit pending approval and newer metadata", () => {
    const sessions = [
      meta({
        pendingApproval: true,
        settledAt: 5,
        groups: { files: true },
      }),
    ];

    const state = migrateSessionIndex({ sessions, activeId: "s1" }, 3);

    expect(state.sessions?.[0]).toMatchObject({
      id: "s1",
      groups: { files: true },
      pendingApproval: true,
      settledAt: 5,
    });
    expect(state.activeId).toBe("s1");
  });

  test("v3 -> v4 drops a non-true pending approval", () => {
    const state = migrateSessionIndex(
      { sessions: [meta({ pendingApproval: "yes" })] },
      3,
    );

    expect(state.sessions?.[0]).not.toHaveProperty("pendingApproval");
  });
});

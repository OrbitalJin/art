import { describe, expect, test } from "bun:test";
import { migrateSessionMeta } from "./migrate";
import type { SessionMeta } from "./types";

type Legacy = Omit<SessionMeta, "groups" | "memoryEnabled"> & {
  groups?: SessionMeta["groups"];
  memoryEnabled?: boolean;
  persona?: string;
};

const meta = (overrides: Legacy): SessionMeta =>
  ({
    id: "s1",
    title: "Session",
    accessMode: "confirm",
    groups: {},
    modelId: "model-1",
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }) as unknown as SessionMeta;

describe("migrateSessionMeta", () => {
  test("legacy memory off becomes a false group and is removed", () => {
    const next = migrateSessionMeta(meta({ memoryEnabled: false }));
    expect(next.groups.memory).toBe(false);
    expect("memoryEnabled" in next).toBe(false);
  });

  test("legacy memory undefined (old default) becomes an on group", () => {
    const next = migrateSessionMeta(meta({}));
    expect(next.groups.memory).toBe(true);
    expect("memoryEnabled" in next).toBe(false);
  });

  test("an explicit group wins over the legacy field", () => {
    const off = migrateSessionMeta(meta({ groups: { memory: false }, memoryEnabled: true }));
    expect(off.groups.memory).toBe(false);
    const on = migrateSessionMeta(meta({ groups: { memory: true }, memoryEnabled: false }));
    expect(on.groups.memory).toBe(true);
  });

  test("still strips a retired type, persona, and a stray approval flag", () => {
    const next = migrateSessionMeta({
      ...meta({}),
      type: "agent",
      persona: "reflective",
      pendingApproval: false,
    } as unknown as SessionMeta & { type?: unknown; persona?: unknown });
    expect("type" in next).toBe(false);
    expect("persona" in next).toBe(false);
    expect(next.pendingApproval).toBeUndefined();
  });
});

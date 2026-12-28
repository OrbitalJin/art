import { describe, expect, test } from "bun:test";
import { getTimeGroup } from "./sidebar-groups";
import {
  bucketSessions,
  filterSessions,
  sessionFilterCounts,
  type SessionFilter,
} from "./session-filter";
import type { SessionMeta } from "@/lib/store/session/types";

const at = (iso: string) => new Date(iso).getTime();

describe("getTimeGroup", () => {
  // Wednesday, December 16 2026, local noon.
  const now = at("2026-12-16T12:00:00");

  test("splits calendar buckets from Monday without overlap", () => {
    expect(getTimeGroup(at("2026-12-16T09:00:00"), now)).toBe("today");
    expect(getTimeGroup(at("2026-12-15T23:00:00"), now)).toBe("yesterday");
    expect(getTimeGroup(at("2026-12-14T08:00:00"), now)).toBe("thisWeek");
    expect(getTimeGroup(at("2026-12-13T23:00:00"), now)).toBe("thisMonth");
    expect(getTimeGroup(at("2026-12-01T00:00:00"), now)).toBe("thisMonth");
    expect(getTimeGroup(at("2026-11-30T23:59:59"), now)).toBe("older");
  });

  test("Monday and Tuesday leave no this-week window", () => {
    const monday = at("2026-12-14T12:00:00");
    expect(getTimeGroup(at("2026-12-14T09:00:00"), monday)).toBe("today");
    expect(getTimeGroup(at("2026-12-13T12:00:00"), monday)).toBe("yesterday");
    expect(getTimeGroup(at("2026-12-12T12:00:00"), monday)).toBe("thisMonth");
  });
});

const makeSession = (
  id: string,
  updatedAt: number,
  overrides: Partial<SessionMeta> = {},
): SessionMeta => ({
  id,
  title: id,
  accessMode: "confirm",
  groups: {},
  modelId: "model-1",
  createdAt: updatedAt,
  updatedAt,
  ...overrides,
});

describe("session filters", () => {
  const now = Date.now();
  const day = 86_400_000;
  const sessions = [
    makeSession("active-today", now),
    makeSession("active-pinned", now - day * 9, { pinned: true }),
    makeSession("active-old", now - day * 90),
    makeSession("settled", now - day * 2, { settledAt: now }),
    makeSession("archived", now - day * 3, { archived: true }),
  ];
  const buckets = bucketSessions(sessions);
  const counts = sessionFilterCounts(buckets);
  const filters: SessionFilter[] = ["today", "yesterday", "thisWeek", "thisMonth", "older"];

  test("counts match the rows each filter returns", () => {
    for (const filter of filters) {
      expect(counts[filter]).toBe(filterSessions(buckets, filter).length);
    }
    expect(counts.all).toBe(buckets.active.length);
    expect(counts.pinned).toBe(1);
  });

  test("every unpinned active session lands in exactly one time group", () => {
    const grouped = filters.flatMap((filter) => filterSessions(buckets, filter));
    const ids = grouped.map((session) => session.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(["active-old", "active-today"]);
  });
});

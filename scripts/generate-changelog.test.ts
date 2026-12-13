import { describe, expect, test } from "bun:test";
import { isKnownType, parseCommitSubject } from "./generate-changelog";

describe("parseCommitSubject", () => {
  test("parses the current <type>(<scope>): <message> style", () => {
    expect(parseCommitSubject("perf(themes): stop colour transitions")).toEqual(
      { type: "perf", scope: "themes", message: "stop colour transitions" },
    );
  });

  test("parses the older <type>: <message> style", () => {
    expect(parseCommitSubject("feat: sidebar rework")).toEqual({
      type: "feat",
      scope: null,
      message: "sidebar rework",
    });
  });

  test("normalizes type and scope casing and padding", () => {
    expect(parseCommitSubject("  Feat( Themes ): Big Change  ")).toEqual({
      type: "feat",
      scope: "themes",
      message: "Big Change",
    });
  });

  test("treats an empty scope as unscoped", () => {
    expect(parseCommitSubject("fix(): chat jumps")).toEqual({
      type: "fix",
      scope: null,
      message: "chat jumps",
    });
  });

  test("tolerates a breaking marker", () => {
    expect(parseCommitSubject("feat(api)!: drop v1")).toEqual({
      type: "feat",
      scope: "api",
      message: "drop v1",
    });
  });

  test("keeps slash types such as ci/cd", () => {
    expect(parseCommitSubject("ci/cd(release): publish builds")).toEqual({
      type: "ci/cd",
      scope: "release",
      message: "publish builds",
    });
  });

  test("keeps the message colon intact", () => {
    expect(parseCommitSubject("fix(chat): stop: the jumping")).toEqual({
      type: "fix",
      scope: "chat",
      message: "stop: the jumping",
    });
  });

  test("rejects subjects without a type prefix", () => {
    expect(parseCommitSubject("Merge branch 'main'")).toBeNull();
    expect(parseCommitSubject("updated TODO")).toBeNull();
  });

  test("rejects subjects without a message", () => {
    expect(parseCommitSubject("feat(themes):   ")).toBeNull();
    expect(parseCommitSubject("feat:")).toBeNull();
  });

  test("rejects nested parentheses in the scope", () => {
    expect(parseCommitSubject("fix(ui (mobile)): x")).toBeNull();
  });
});

describe("isKnownType", () => {
  test("accepts current and legacy types", () => {
    for (const type of ["feat", "fix", "perf", "refactor", "chore", "ci/cd"]) {
      expect(isKnownType(type)).toBe(true);
    }

    for (const type of ["fixed", "updated", "added", "tweaks", "patch"]) {
      expect(isKnownType(type)).toBe(true);
    }
  });

  test("rejects unlisted types", () => {
    expect(isKnownType("docs")).toBe(false);
    expect(isKnownType("release")).toBe(false);
  });
});

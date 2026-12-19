import { describe, expect, test } from "bun:test";
import { defaultGroups } from "./meta";
import { quickTurnFor, sessionActs, turnActs } from "./scope";

const session = (groups: Record<string, boolean> = {}) => ({
  groups: { ...defaultGroups(), ...groups },
  folders: [],
});

describe("turn scope", () => {
  test("a bare session does not act by itself", () => {
    expect(sessionActs(session())).toBe(false);
  });

  test("an enabled memory notebook makes a bare session act", () => {
    expect(turnActs(session(), true)).toBe(true);
  });

  test("a bare session with memory off is a quick turn", () => {
    expect(quickTurnFor(false, session(), false)).toBe(true);
  });

  test("a bare session with memory on is a full turn", () => {
    expect(quickTurnFor(false, session(), true)).toBe(false);
  });

  test("an explicit quick answer still drops writes", () => {
    expect(quickTurnFor(true, session({ tasks: true }), true)).toBe(true);
  });

  test("tool scope alone still makes a full turn", () => {
    expect(quickTurnFor(false, session({ tasks: true }), false)).toBe(false);
  });
});

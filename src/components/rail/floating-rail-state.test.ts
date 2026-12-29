import { describe, expect, test } from "bun:test";
import {
  railClose,
  railPeek,
  railPin,
  railSelect,
  railToggle,
  type FloatingRailState,
} from "./floating-rail-state";

const state = (
  overrides: Partial<FloatingRailState> = {},
): FloatingRailState => ({
  railOpen: false,
  railPinned: false,
  railSection: null,
  ...overrides,
});

describe("floating rail transitions", () => {
  test("clicking an icon peeks one section and clicking it again pins the stack", () => {
    const peek = railSelect(state(), "tools");
    expect(peek).toEqual({
      railOpen: true,
      railPinned: false,
      railSection: "tools",
    });

    const pinned = railSelect(
      state({ railOpen: true, railPinned: false, railSection: "tools" }),
      "tools",
    );
    expect(pinned).toEqual({ railOpen: true, railPinned: true });
  });

  test("clicking a different icon switches the peek and unpins", () => {
    const next = railSelect(
      state({ railOpen: true, railPinned: true, railSection: "tools" }),
      "model",
    );
    expect(next).toEqual({
      railOpen: true,
      railPinned: false,
      railSection: "model",
    });
  });

  test("Mod+. toggles closed to pinned, peek to pinned, and pinned to closed", () => {
    expect(railToggle(state())).toEqual({ railOpen: true, railPinned: true });
    expect(
      railToggle(state({ railOpen: true, railPinned: false, railSection: "access" })),
    ).toEqual({ railOpen: true, railPinned: true });
    expect(
      railToggle(state({ railOpen: true, railPinned: true, railSection: "access" })),
    ).toEqual({ railOpen: false, railPinned: false });
  });

  test("close, scrim, and Esc share the same dismiss transition", () => {
    expect(railClose()).toEqual({ railOpen: false, railPinned: false });
    expect(railPeek("outline")).toEqual({
      railOpen: true,
      railPinned: false,
      railSection: "outline",
    });
    expect(railPin()).toEqual({ railOpen: true, railPinned: true });
  });
});

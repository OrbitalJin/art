import { describe, expect, test } from "bun:test";
import {
  arrange,
  dropTile,
  normalizeIntervalState,
  type Placement,
} from "./layout";

const base = (): Placement => ({
  big: "clock",
  side: ["player", "memo"],
  edge: "left",
});

describe("dropTile", () => {
  test("dropping a side tile on an edge makes it big there", () => {
    expect(dropTile(base(), "memo", { type: "edge", edge: "top" })).toEqual({
      big: "memo",
      side: ["player", "clock"],
      edge: "top",
    });
  });

  test("dropping the big tile on another edge only moves the edge", () => {
    expect(dropTile(base(), "clock", { type: "edge", edge: "right" })).toEqual({
      big: "clock",
      side: ["player", "memo"],
      edge: "right",
    });
  });

  test("dropping on another tile swaps their slots", () => {
    expect(dropTile(base(), "clock", { type: "swap", tile: "memo" })).toEqual({
      big: "memo",
      side: ["player", "clock"],
      edge: "left",
    });
    expect(
      dropTile(base(), "player", { type: "swap", tile: "memo" }),
    ).toEqual({
      big: "clock",
      side: ["memo", "player"],
      edge: "left",
    });
  });

  test("no-ops return null", () => {
    expect(dropTile(base(), "clock", null)).toBeNull();
    expect(
      dropTile(base(), "clock", { type: "swap", tile: "clock" }),
    ).toBeNull();
    expect(
      dropTile(base(), "clock", { type: "edge", edge: "left" }),
    ).toBeNull();
  });
});

describe("arrange", () => {
  test("any tile can take the big slot", () => {
    const arrangement = arrange("player", ["clock", "memo"], "bottom");
    expect(arrangement.big).toBe("player");
    expect(arrangement.side).toEqual(["clock", "memo"]);
    expect(arrangement.orientation).toBe("vertical");
    expect(arrangement.bigFirst).toBe(false);
  });
});

describe("normalizeIntervalState", () => {
  test("migrates the old main/edge shape", () => {
    const state = normalizeIntervalState({
      main: "memo",
      edge: "bottom",
      outer: { horizontal: { main: 60, side: 40 } },
      inner: { vertical: { player: 30, other: 70 } },
    });

    expect(state.big).toBe("memo");
    expect(state.side).toEqual(["player", "clock"]);
    expect(state.edge).toBe("bottom");
    expect(state.outer.horizontal).toEqual({ main: 60, side: 40 });
    expect(state.inner.vertical).toEqual({ "side-0": 30, "side-1": 70 });
  });

  test("uses the 60/40 default column split", () => {
    const state = normalizeIntervalState(null);
    expect(state.outer.horizontal).toEqual({ main: 60, side: 40 });
  });

  test("rejects a side list that repeats the big tile", () => {
    const state = normalizeIntervalState({
      big: "memo",
      side: ["memo", "clock"],
      edge: "nope",
    });

    expect(state.big).toBe("memo");
    expect(state.side).toEqual(["player", "clock"]);
    expect(state.edge).toBe("left");
  });
});

import { describe, expect, test } from "bun:test";
import {
  applyPreset,
  clampClockPercent,
  DEFAULT_INTERVAL_STATE,
  layoutOf,
  MAX_CLOCK_PERCENT,
  MIN_CLOCK_PERCENT,
  normalizeIntervalState,
  replaceLayout,
  swapOrder,
} from "./layout";

describe("defaults", () => {
  test("Split is the default preset at 50/50", () => {
    const state = normalizeIntervalState(null);
    expect(state.preset).toBe("split");
    expect(layoutOf(state)).toEqual({
      order: ["clock", "memo"],
      clockPercent: 50,
    });
    expect(state).toEqual(DEFAULT_INTERVAL_STATE);
  });

  test("presets carry their own clock percentage", () => {
    const state = normalizeIntervalState({ preset: "wide-memo", layouts: {} });
    expect(layoutOf(state).clockPercent).toBe(40);
    const wideClock = normalizeIntervalState({ preset: "wide-clock", layouts: {} });
    expect(layoutOf(wideClock).clockPercent).toBe(60);
  });
});

describe("applyPreset / replaceLayout", () => {
  test("layouts remember custom side and split per preset", () => {
    const base = normalizeIntervalState(null);
    const custom = replaceLayout(base, {
      order: ["memo", "clock"],
      clockPercent: 64,
    });
    const wideMemo = applyPreset(custom, "wide-memo");
    expect(layoutOf(wideMemo)).toEqual({
      order: ["clock", "memo"],
      clockPercent: 40,
    });

    const back = applyPreset(wideMemo, "split");
    expect(layoutOf(back)).toEqual({ order: ["memo", "clock"], clockPercent: 64 });
  });
});

describe("swapOrder", () => {
  test("flips the two columns", () => {
    expect(swapOrder(["clock", "memo"])).toEqual(["memo", "clock"]);
    expect(swapOrder(["memo", "clock"])).toEqual(["clock", "memo"]);
  });
});

describe("normalizeIntervalState", () => {
  test("falls back for older shapes", () => {
    expect(
      normalizeIntervalState({
        big: "memo",
        side: ["player", "clock"],
        edge: "top",
      }),
    ).toEqual(DEFAULT_INTERVAL_STATE);
    expect(
      normalizeIntervalState({ side: "right", half: true, timerWidth: 300 }),
    ).toEqual(DEFAULT_INTERVAL_STATE);
    expect(
      normalizeIntervalState({
        preset: "studio",
        layouts: { studio: { order: ["timer", "memo", "queue"], timerWidth: 244 } },
      }),
    ).toEqual(DEFAULT_INTERVAL_STATE);
    expect(normalizeIntervalState("nope")).toEqual(DEFAULT_INTERVAL_STATE);
  });

  test("repairs invalid order and clamps the split", () => {
    const state = normalizeIntervalState({
      preset: "wide-clock",
      layouts: {
        "wide-clock": {
          order: ["clock", "clock"],
          clockPercent: 99,
        },
      },
    });

    expect(state.preset).toBe("wide-clock");
    expect(layoutOf(state)).toEqual({
      order: ["clock", "memo"],
      clockPercent: MAX_CLOCK_PERCENT,
    });
    expect(state.layouts.split).toEqual(DEFAULT_INTERVAL_STATE.layouts.split);
  });

  test("keeps a valid custom order and ignores junk percentages", () => {
    const state = normalizeIntervalState({
      preset: "wide-memo",
      layouts: {
        "wide-memo": {
          order: ["memo", "clock"],
          clockPercent: Number.NaN,
        },
      },
    });

    expect(layoutOf(state)).toEqual({
      order: ["memo", "clock"],
      clockPercent: 40,
    });
  });
});

describe("clampClockPercent", () => {
  test("clamps to the allowed range", () => {
    expect(clampClockPercent(5)).toBe(MIN_CLOCK_PERCENT);
    expect(clampClockPercent(50)).toBe(50);
    expect(clampClockPercent(999)).toBe(MAX_CLOCK_PERCENT);
  });
});

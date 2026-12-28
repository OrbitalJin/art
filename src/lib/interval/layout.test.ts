import { describe, expect, test } from "bun:test";
import {
  applyPreset,
  clampTimerWidth,
  DEFAULT_INTERVAL_STATE,
  MAX_TIMER_WIDTH,
  MIN_TIMER_WIDTH,
  normalizeIntervalState,
  presetOf,
  swapTimerSide,
} from "./layout";

describe("presetOf", () => {
  test("derives presets from side and Half state", () => {
    expect(presetOf({ side: "left", half: false, timerWidth: 244 })).toBe(
      "margin",
    );
    expect(presetOf({ side: "right", half: false, timerWidth: 244 })).toBe(
      "mirror",
    );
    expect(presetOf({ side: "left", half: true, timerWidth: 244 })).toBe(
      "half",
    );
    expect(presetOf({ side: "right", half: true, timerWidth: 244 })).toBe(
      "half",
    );
  });
});

describe("applyPreset", () => {
  test("sets side and default width for Margin and Mirror", () => {
    expect(
      applyPreset({ side: "right", half: true, timerWidth: 380 }, "margin"),
    ).toEqual({ side: "left", half: false, timerWidth: 244 });
    expect(
      applyPreset({ side: "left", half: true, timerWidth: 380 }, "mirror"),
    ).toEqual({ side: "right", half: false, timerWidth: 244 });
  });

  test("Half keeps the current side and remembers pixel width", () => {
    expect(
      applyPreset({ side: "right", half: false, timerWidth: 310 }, "half"),
    ).toEqual({ side: "right", half: true, timerWidth: 310 });
  });
});

describe("swapTimerSide", () => {
  test("flips the side and preserves width, including Half", () => {
    expect(
      swapTimerSide({ side: "left", half: false, timerWidth: 310 }),
    ).toEqual({ side: "right", half: false, timerWidth: 310 });
    expect(
      swapTimerSide({ side: "left", half: true, timerWidth: 310 }),
    ).toEqual({ side: "right", half: true, timerWidth: 310 });
  });
});

describe("normalizeIntervalState", () => {
  test("falls back to the default for legacy bento shapes and junk", () => {
    expect(
      normalizeIntervalState({
        big: "memo",
        side: ["player", "clock"],
        edge: "top",
      }),
    ).toEqual(DEFAULT_INTERVAL_STATE);
    expect(normalizeIntervalState(null)).toEqual(DEFAULT_INTERVAL_STATE);
    expect(normalizeIntervalState("nope")).toEqual(DEFAULT_INTERVAL_STATE);
  });

  test("keeps valid values and clamps the width", () => {
    expect(
      normalizeIntervalState({ side: "right", half: false, timerWidth: 320 }),
    ).toEqual({ side: "right", half: false, timerWidth: 320 });
    expect(
      normalizeIntervalState({ side: "left", timerWidth: 9999 }),
    ).toEqual({ side: "left", half: false, timerWidth: MAX_TIMER_WIDTH });
    expect(
      normalizeIntervalState({ side: "left", timerWidth: 1 }),
    ).toEqual({ side: "left", half: false, timerWidth: MIN_TIMER_WIDTH });
    expect(
      normalizeIntervalState({ side: "left", timerWidth: Number.NaN }),
    ).toEqual(DEFAULT_INTERVAL_STATE);
  });

  test("preserves Half", () => {
    expect(
      normalizeIntervalState({ side: "right", half: true, timerWidth: 300 }),
    ).toEqual({ side: "right", half: true, timerWidth: 300 });
  });
});

describe("clampTimerWidth", () => {
  test("clamps to the allowed range", () => {
    expect(clampTimerWidth(100)).toBe(MIN_TIMER_WIDTH);
    expect(clampTimerWidth(300)).toBe(300);
    expect(clampTimerWidth(999)).toBe(MAX_TIMER_WIDTH);
  });
});

import { describe, expect, test } from "bun:test";
import {
  applyPreset,
  clampColumnWidth,
  DEFAULT_INTERVAL_STATE,
  DEFAULT_ORDER,
  layoutOf,
  MAX_COLUMN_WIDTH,
  fitColumnWidths,
  MIN_COLUMN_WIDTH,
  movePane,
  normalizeIntervalState,
  replaceLayout,
  resizeColumns,
} from "./layout";

describe("defaults", () => {
  test("Studio is the default preset with three columns", () => {
    const state = normalizeIntervalState(null);
    expect(state.preset).toBe("studio");
    expect(layoutOf(state)).toEqual({
      order: ["timer", "memo", "queue"],
      timerWidth: 244,
      queueWidth: 216,
      queueCollapsed: false,
    });
    expect(state).toEqual(DEFAULT_INTERVAL_STATE);
  });
});

describe("applyPreset / replaceLayout", () => {
  test("presets remember their own order, widths and collapse state", () => {
    const base = normalizeIntervalState(null);
    const customStudio = replaceLayout(base, {
      order: ["memo", "timer", "queue"],
      timerWidth: 300,
      queueWidth: 240,
      queueCollapsed: true,
    });
    const onWideMemo = applyPreset(customStudio, "wide-memo");

    expect(layoutOf(customStudio).timerWidth).toBe(300);
    expect(layoutOf(onWideMemo).timerWidth).toBe(196);
    expect(layoutOf(onWideMemo).queueCollapsed).toBe(false);

    const back = applyPreset(onWideMemo, "studio");
    expect(layoutOf(back)).toEqual({
      order: ["memo", "timer", "queue"],
      timerWidth: 300,
      queueWidth: 240,
      queueCollapsed: true,
    });
  });
});

describe("movePane", () => {
  test("moves a pane to a target slot like an array move", () => {
    expect(movePane(DEFAULT_ORDER, "timer", 2)).toEqual([
      "memo",
      "queue",
      "timer",
    ]);
    expect(movePane(DEFAULT_ORDER, "queue", 0)).toEqual([
      "queue",
      "timer",
      "memo",
    ]);
    expect(movePane(DEFAULT_ORDER, "memo", 1)).toEqual(DEFAULT_ORDER);
    expect(movePane(DEFAULT_ORDER, "timer", 99)).toEqual([
      "memo",
      "queue",
      "timer",
    ]);
  });
});

describe("normalizeIntervalState", () => {
  test("falls back for legacy bento and Margin shapes", () => {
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
    expect(normalizeIntervalState("nope")).toEqual(DEFAULT_INTERVAL_STATE);
  });

  test("repairs a partial layout without discarding valid fields", () => {
    const state = normalizeIntervalState({
      preset: "wide-queue",
      layouts: {
        "wide-queue": {
          order: ["queue", "memo", "queue"],
          timerWidth: 9999,
          queueWidth: 10,
          queueCollapsed: true,
        },
      },
    });

    expect(state.preset).toBe("wide-queue");
    expect(layoutOf(state)).toEqual({
      order: ["timer", "memo", "queue"],
      timerWidth: MAX_COLUMN_WIDTH,
      queueWidth: MIN_COLUMN_WIDTH,
      queueCollapsed: true,
    });
    // Untouched presets keep their defaults.
    expect(state.layouts.studio).toEqual(DEFAULT_INTERVAL_STATE.layouts.studio);
  });

  test("accepts a valid custom order and ignores junk widths", () => {
    const state = normalizeIntervalState({
      preset: "wide-memo",
      layouts: {
        "wide-memo": {
          order: ["memo", "queue", "timer"],
          timerWidth: Number.NaN,
          queueWidth: 250,
        },
      },
    });

    expect(layoutOf(state)).toEqual({
      order: ["memo", "queue", "timer"],
      timerWidth: 196,
      queueWidth: 250,
      queueCollapsed: false,
    });
  });
});

describe("clampColumnWidth", () => {
  test("clamps to the allowed rail range", () => {
    expect(clampColumnWidth(10)).toBe(MIN_COLUMN_WIDTH);
    expect(clampColumnWidth(300)).toBe(300);
    expect(clampColumnWidth(9999)).toBe(MAX_COLUMN_WIDTH);
  });
});

describe("fitColumnWidths / resizeColumns", () => {
  test("scales rails down when a saved layout no longer fits", () => {
    const fitted = fitColumnWidths(
      { timerWidth: 420, queueWidth: 420 },
      ["timer", "memo", "queue"],
      900,
    );
    expect(fitted.timerWidth + fitted.queueWidth).toBeLessThanOrEqual(
      900 - 2 - 280,
    );
    expect(fitted.timerWidth).toBeGreaterThanOrEqual(MIN_COLUMN_WIDTH);
    expect(fitted.queueWidth).toBeGreaterThanOrEqual(MIN_COLUMN_WIDTH);
  });

  test("a seam beside the memo page resizes the fixed rail", () => {
    const next = resizeColumns(
      { timerWidth: 244, queueWidth: 216 },
      ["timer", "memo", "queue"],
      "timer",
      "memo",
      40,
      950,
    );
    expect(next).toEqual({ timerWidth: 284, queueWidth: 216 });

    const fromQueue = resizeColumns(
      { timerWidth: 244, queueWidth: 216 },
      ["timer", "memo", "queue"],
      "memo",
      "queue",
      20,
      950,
    );
    // Dragging the right seam to the right shrinks the queue rail.
    expect(fromQueue.queueWidth).toBe(196);
  });

  test("two fixed rails split a delta without changing their total", () => {
    const next = resizeColumns(
      { timerWidth: 244, queueWidth: 216 },
      ["timer", "queue", "memo"],
      "timer",
      "queue",
      30,
      1100,
    );
    expect(next).toEqual({ timerWidth: 274, queueWidth: 186 });
    expect(next.timerWidth + next.queueWidth).toBe(460);
  });

  test("resizing respects the minimum column width", () => {
    const tiny = resizeColumns(
      { timerWidth: 244, queueWidth: 216 },
      ["timer", "memo", "queue"],
      "timer",
      "memo",
      9999,
      950,
    );
    expect(tiny.timerWidth).toBeLessThanOrEqual(950 - 2 - 280 - 216);
  });
});

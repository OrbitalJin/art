// The interval page's layout model: a two-column split between the clock
// column (timer + player dock) and the memo page, with three named width
// presets and a remembered side + split per preset.

export const INTERVAL_DESKTOP_QUERY = "(min-width: 900px)";

export type PaneId = "clock" | "memo";
export type IntervalPreset = "split" | "wide-memo" | "wide-clock";

export const MIN_CLOCK_PERCENT = 30;
export const MAX_CLOCK_PERCENT = 70;
export const DEFAULT_CLOCK_PERCENT = 50;

export interface ColumnLayout {
  order: [PaneId, PaneId];
  /** Share of the row given to the clock column, in percent. */
  clockPercent: number;
}

export interface IntervalState {
  preset: IntervalPreset;
  layouts: Record<IntervalPreset, ColumnLayout>;
}

const PRESET_CLOCK_PERCENT: Record<IntervalPreset, number> = {
  split: 50,
  "wide-memo": 40,
  "wide-clock": 60,
};

export const DEFAULT_ORDER: [PaneId, PaneId] = ["clock", "memo"];

const defaultLayout = (preset: IntervalPreset): ColumnLayout => ({
  order: [...DEFAULT_ORDER],
  clockPercent: PRESET_CLOCK_PERCENT[preset],
});

const defaults = (): IntervalState => ({
  preset: "split",
  layouts: {
    split: defaultLayout("split"),
    "wide-memo": defaultLayout("wide-memo"),
    "wide-clock": defaultLayout("wide-clock"),
  },
});

export const DEFAULT_INTERVAL_STATE: IntervalState = defaults();

export const clampClockPercent = (value: number) =>
  Math.min(MAX_CLOCK_PERCENT, Math.max(MIN_CLOCK_PERCENT, value));

const isPane = (value: unknown): value is PaneId =>
  value === "clock" || value === "memo";

const isPreset = (value: unknown): value is IntervalPreset =>
  value === "split" || value === "wide-memo" || value === "wide-clock";

function readOrder(value: unknown): [PaneId, PaneId] {
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every(isPane) &&
    new Set(value).size === 2
  ) {
    return [value[0], value[1]];
  }
  return [...DEFAULT_ORDER];
}

function readColumnLayout(value: unknown, preset: IntervalPreset): ColumnLayout {
  const fallback = defaultLayout(preset);
  if (!value || typeof value !== "object") return fallback;

  const raw = value as Record<string, unknown>;
  const clockPercent =
    typeof raw.clockPercent === "number" && Number.isFinite(raw.clockPercent)
      ? clampClockPercent(raw.clockPercent)
      : fallback.clockPercent;

  return {
    order: readOrder(raw.order),
    clockPercent,
  };
}

/** Survives older saved shapes (bento, Margin, three-column) by falling back. */
export function normalizeIntervalState(value: unknown): IntervalState {
  if (!value || typeof value !== "object") return defaults();

  const raw = value as Record<string, unknown>;
  if (!isPreset(raw.preset) || !raw.layouts || typeof raw.layouts !== "object") {
    return defaults();
  }

  const layouts = raw.layouts as Record<string, unknown>;
  return {
    preset: raw.preset,
    layouts: {
      split: readColumnLayout(layouts.split, "split"),
      "wide-memo": readColumnLayout(layouts["wide-memo"], "wide-memo"),
      "wide-clock": readColumnLayout(layouts["wide-clock"], "wide-clock"),
    },
  };
}

export const layoutOf = (state: IntervalState): ColumnLayout =>
  state.layouts[state.preset];

export const applyPreset = (
  state: IntervalState,
  preset: IntervalPreset,
): IntervalState => ({ ...state, preset });

export const replaceLayout = (
  state: IntervalState,
  layout: ColumnLayout,
): IntervalState => ({
  ...state,
  layouts: { ...state.layouts, [state.preset]: layout },
});

/** Flips which column is on the left, keeping the clock's share the same. */
export const swapOrder = (
  order: [PaneId, PaneId],
): [PaneId, PaneId] =>
  order[0] === "clock" ? ["memo", "clock"] : ["clock", "memo"];

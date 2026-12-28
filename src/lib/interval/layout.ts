// The interval page's layout model: one fixed-width timer column beside the
// memo page, with three named presets derived from three persisted values:
// which side the timer sits on, whether the two columns are equal, and the
// timer column's pixel width.
//
// Margin and Mirror share the default 244px column; Half ignores the pixel
// width and splits the page evenly. Dragging the seam out of Half turns it into
// a fixed-width column, and swapping panes flips the side without losing width.

export const INTERVAL_DESKTOP_QUERY = "(min-width: 768px)";

export type TimerSide = "left" | "right";
export type IntervalPreset = "margin" | "mirror" | "half";

export const MIN_TIMER_WIDTH = 200;
export const MAX_TIMER_WIDTH = 440;
export const DEFAULT_TIMER_WIDTH = 244;

export interface IntervalState {
  /** Which side of the seam holds the timer column. */
  side: TimerSide;
  /** Equal columns; the pixel width is remembered for leaving Half. */
  half: boolean;
  /** Timer column width in pixels when `half` is false. */
  timerWidth: number;
}

export const DEFAULT_INTERVAL_STATE: IntervalState = {
  side: "left",
  half: false,
  timerWidth: DEFAULT_TIMER_WIDTH,
};

export const clampTimerWidth = (value: number) =>
  Math.min(MAX_TIMER_WIDTH, Math.max(MIN_TIMER_WIDTH, value));

/** The named preset matching the current geometry. */
export function presetOf(state: IntervalState): IntervalPreset {
  if (state.half) return "half";
  return state.side === "left" ? "margin" : "mirror";
}

/**
 * Applies a named preset. Margin and Mirror set both the side and the default
 * width; Half keeps the current side and remembers the previous width.
 */
export function applyPreset(
  state: IntervalState,
  preset: IntervalPreset,
): IntervalState {
  switch (preset) {
    case "margin":
      return { side: "left", half: false, timerWidth: DEFAULT_TIMER_WIDTH };
    case "mirror":
      return { side: "right", half: false, timerWidth: DEFAULT_TIMER_WIDTH };
    case "half":
      return { ...state, half: true };
  }
}

/** Moves the timer to the other side of the seam without changing its width. */
export function swapTimerSide(state: IntervalState): IntervalState {
  return {
    ...state,
    side: state.side === "left" ? "right" : "left",
  };
}

/** Survives old saved shapes (the former three-tile bento) by falling back. */
export function normalizeIntervalState(value: unknown): IntervalState {
  if (!value || typeof value !== "object") return { ...DEFAULT_INTERVAL_STATE };

  const raw = value as Record<string, unknown>;
  const side: TimerSide | null =
    raw.side === "left" || raw.side === "right" ? raw.side : null;
  if (!side) return { ...DEFAULT_INTERVAL_STATE };

  const timerWidth =
    typeof raw.timerWidth === "number" && Number.isFinite(raw.timerWidth)
      ? clampTimerWidth(raw.timerWidth)
      : DEFAULT_TIMER_WIDTH;

  return {
    side,
    half: raw.half === true,
    timerWidth,
  };
}

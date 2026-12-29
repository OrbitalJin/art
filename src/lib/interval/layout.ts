// The interval page's layout model: three hairline columns (timer, memo,
// queue), with a few named presets and full per-preset freedom to resize or
// reorder them.
//
// Widths are pixels for the rails (timer and queue) while the memo page takes
// the remaining space. Every preset remembers its own order, rail widths and
// whether the queue column is collapsed, so switching presets never destroys
// a customization.

export const INTERVAL_DESKTOP_QUERY = "(min-width: 900px)";

export type PaneId = "timer" | "memo" | "queue";
export type IntervalPreset = "studio" | "wide-memo" | "wide-queue";

export const MIN_COLUMN_WIDTH = 176;
export const MAX_COLUMN_WIDTH = 420;
export const MIN_MEMO_WIDTH = 280;

export interface ColumnLayout {
  order: [PaneId, PaneId, PaneId];
  timerWidth: number;
  queueWidth: number;
  queueCollapsed: boolean;
}

export interface IntervalState {
  preset: IntervalPreset;
  layouts: Record<IntervalPreset, ColumnLayout>;
}

const PRESET_WIDTHS: Record<
  IntervalPreset,
  { timerWidth: number; queueWidth: number }
> = {
  studio: { timerWidth: 244, queueWidth: 216 },
  "wide-memo": { timerWidth: 196, queueWidth: 176 },
  "wide-queue": { timerWidth: 216, queueWidth: 288 },
};

export const DEFAULT_ORDER: [PaneId, PaneId, PaneId] = [
  "timer",
  "memo",
  "queue",
];

const defaultLayout = (preset: IntervalPreset): ColumnLayout => ({
  order: [...DEFAULT_ORDER],
  ...PRESET_WIDTHS[preset],
  queueCollapsed: false,
});

const defaults = (): IntervalState => ({
  preset: "studio",
  layouts: {
    studio: defaultLayout("studio"),
    "wide-memo": defaultLayout("wide-memo"),
    "wide-queue": defaultLayout("wide-queue"),
  },
});

export const DEFAULT_INTERVAL_STATE: IntervalState = defaults();

export const clampColumnWidth = (value: number) =>
  Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, value));

const isPane = (value: unknown): value is PaneId =>
  value === "timer" || value === "memo" || value === "queue";

const isPreset = (value: unknown): value is IntervalPreset =>
  value === "studio" || value === "wide-memo" || value === "wide-queue";

function readOrder(value: unknown): [PaneId, PaneId, PaneId] {
  if (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every(isPane) &&
    new Set(value).size === 3
  ) {
    return [value[0], value[1], value[2]];
  }
  return [...DEFAULT_ORDER];
}

function readColumnLayout(value: unknown, preset: IntervalPreset): ColumnLayout {
  const fallback = defaultLayout(preset);
  if (!value || typeof value !== "object") return fallback;

  const raw = value as Record<string, unknown>;
  const clamp = (next: unknown, fallbackValue: number) =>
    typeof next === "number" && Number.isFinite(next)
      ? clampColumnWidth(next)
      : fallbackValue;

  return {
    order: readOrder(raw.order),
    timerWidth: clamp(raw.timerWidth, fallback.timerWidth),
    queueWidth: clamp(raw.queueWidth, fallback.queueWidth),
    queueCollapsed: raw.queueCollapsed === true,
  };
}

/** Survives old saved shapes (bento, Margin) by falling back cleanly. */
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
      studio: readColumnLayout(layouts.studio, "studio"),
      "wide-memo": readColumnLayout(layouts["wide-memo"], "wide-memo"),
      "wide-queue": readColumnLayout(layouts["wide-queue"], "wide-queue"),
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

/** Moves a pane to a new slot (array move, clamped to the valid range). */
export function movePane(
  order: [PaneId, PaneId, PaneId],
  pane: PaneId,
  targetIndex: number,
): [PaneId, PaneId, PaneId] {
  const from = order.indexOf(pane);
  if (from === -1) return order;

  const target = Math.max(0, Math.min(order.length - 1, targetIndex));
  if (target === from) return order;

  const next = order.filter((entry) => entry !== pane);
  next.splice(target, 0, pane);
  return next as [PaneId, PaneId, PaneId];
}

export interface ColumnWidths {
  timerWidth: number;
  queueWidth: number;
}

/**
 * Ensures the two rails still leave room for the memo page in a given board
 * width, scaling them down together if a saved layout no longer fits.
 */
export function fitColumnWidths(
  widths: ColumnWidths,
  visible: readonly PaneId[],
  boardWidth: number,
): ColumnWidths {
  let timerWidth = clampColumnWidth(widths.timerWidth);
  let queueWidth = clampColumnWidth(widths.queueWidth);

  const rails = visible.filter((pane) => pane !== "memo");
  if (boardWidth <= 0 || rails.length === 0) return { timerWidth, queueWidth };

  const seams = Math.max(0, visible.length - 1);
  const maxTotal = Math.max(
    MIN_COLUMN_WIDTH * rails.length,
    boardWidth - seams - MIN_MEMO_WIDTH,
  );

  const hasTimer = rails.includes("timer");
  const hasQueue = rails.includes("queue");

  if (hasTimer && hasQueue && timerWidth + queueWidth > maxTotal) {
    const ratio = timerWidth / (timerWidth + queueWidth);
    timerWidth = Math.min(
      MAX_COLUMN_WIDTH,
      Math.min(
        maxTotal - MIN_COLUMN_WIDTH,
        Math.max(MIN_COLUMN_WIDTH, Math.floor(maxTotal * ratio)),
      ),
    );
    queueWidth = Math.min(
      MAX_COLUMN_WIDTH,
      Math.max(MIN_COLUMN_WIDTH, maxTotal - timerWidth),
    );
  } else if (hasTimer && !hasQueue) {
    timerWidth = Math.min(timerWidth, maxTotal);
  } else if (hasQueue && !hasTimer) {
    queueWidth = Math.min(queueWidth, maxTotal);
  }

  return { timerWidth, queueWidth };
}

function clampPair(
  widths: ColumnWidths,
  key: "timerWidth" | "queueWidth",
  value: number,
): ColumnWidths {
  return { ...widths, [key]: clampColumnWidth(value) };
}

/**
 * Applies a pointer/keyboard delta to the seam between `left` and `right`.
 * A fixed rail next to the memo page absorbs the delta; two fixed rails split
 * it while keeping their combined width constant.
 */
export function resizeColumns(
  widths: ColumnWidths,
  visible: readonly PaneId[],
  left: PaneId,
  right: PaneId,
  delta: number,
  boardWidth: number,
): ColumnWidths {
  const current = fitColumnWidths(widths, visible, boardWidth);
  const leftFixed = left !== "memo";
  const rightFixed = right !== "memo";
  if (!leftFixed && !rightFixed) return current;

  const keyOf = (pane: PaneId) =>
    pane === "timer" ? ("timerWidth" as const) : ("queueWidth" as const);

  const seams = Math.max(0, visible.length - 1);
  const maxTotal = Math.max(
    MIN_COLUMN_WIDTH * visible.filter((pane) => pane !== "memo").length,
    boardWidth - seams - MIN_MEMO_WIDTH,
  );

  if (leftFixed && rightFixed) {
    const leftKey = keyOf(left);
    const rightKey = keyOf(right);
    const pairTotal = current[leftKey] + current[rightKey];
    const minLeft = Math.max(MIN_COLUMN_WIDTH, pairTotal - MAX_COLUMN_WIDTH);
    const maxLeft = Math.min(MAX_COLUMN_WIDTH, pairTotal - MIN_COLUMN_WIDTH);
    const nextLeft = Math.min(
      maxLeft,
      Math.max(minLeft, current[leftKey] + delta),
    );
    return {
      ...current,
      [leftKey]: nextLeft,
      [rightKey]: pairTotal - nextLeft,
    };
  }

  const fixedPane = leftFixed ? left : right;
  const key = keyOf(fixedPane);
  const start = current[key];
  const raw = leftFixed ? start + delta : start - delta;

  const otherFixed =
    (visible.includes("timer") && fixedPane !== "timer"
      ? current.timerWidth
      : 0) +
    (visible.includes("queue") && fixedPane !== "queue"
      ? current.queueWidth
      : 0);
  const maxAllowed = Math.min(
    MAX_COLUMN_WIDTH,
    Math.max(MIN_COLUMN_WIDTH, maxTotal - otherFixed),
  );

  return clampPair(current, key, Math.min(maxAllowed, Math.max(MIN_COLUMN_WIDTH, raw)));
}

// The interval page's bento arrangement, as data.
//
// The page is built from two nested shadcn `ResizablePanelGroup`s: an outer
// group splits the big tile from the side strip, and the side strip splits the
// player from the remaining tile. Everything that changes when the arrangement
// changes — group orientations, panel order, panel minimums — is derived here
// so the page stays a thin view.

import type { Layout } from "react-resizable-panels";

export type Edge = "left" | "right" | "top" | "bottom";

/** The tile that takes the big slot. The other one joins the player. */
export type Main = "clock" | "memo";

export type Orientation = "horizontal" | "vertical";

export interface Arrangement {
  /** Axis the big tile and the side strip are split along. */
  orientation: Orientation;
  /** The big tile takes the leading slot (left/top) rather than the trailing one. */
  bigFirst: boolean;
  /** The tile in the big slot. */
  big: Main;
  /** The tile that shares the side strip with the player. */
  other: Main;
  /** The side strip splits on the perpendicular axis. */
  sideOrientation: Orientation;
  /** Panel minimums in pixels, each measured along its own group's axis. */
  minSize: { main: number; side: number; player: number; other: number };
}

// Pixel minimums per tile: the size below which the tile's own content breaks.
const TILE_MIN = {
  player: { width: 240, height: 132 },
  clockBig: { width: 320, height: 190 },
  clockSmall: { width: 220, height: 160 },
  memoBig: { width: 220, height: 150 },
  memoSmall: { width: 168, height: 120 },
} as const;

export function arrange(main: Main, edge: Edge): Arrangement {
  const orientation: Orientation =
    edge === "left" || edge === "right" ? "horizontal" : "vertical";
  const sideOrientation: Orientation =
    orientation === "horizontal" ? "vertical" : "horizontal";
  const other: Main = main === "clock" ? "memo" : "clock";

  const bigMin = main === "clock" ? TILE_MIN.clockBig : TILE_MIN.memoBig;
  const otherMin = other === "clock" ? TILE_MIN.clockSmall : TILE_MIN.memoSmall;
  const playerMin = TILE_MIN.player;

  // A panel's minimum is measured along its group's axis.
  const along = (size: { width: number; height: number }, axis: Orientation) =>
    axis === "horizontal" ? size.width : size.height;

  return {
    orientation,
    bigFirst: edge === "left" || edge === "top",
    big: main,
    other,
    sideOrientation,
    minSize: {
      main: along(bigMin, orientation),
      // The side strip must fit whichever of its two tiles is wider along the
      // outer axis.
      side: Math.max(along(playerMin, orientation), along(otherMin, orientation)),
      player: along(playerMin, sideOrientation),
      other: along(otherMin, sideOrientation),
    },
  };
}

/** First paint sizes, per group orientation, keyed by panel id. */
export const DEFAULT_LAYOUTS: Record<
  "outer" | "inner",
  Record<Orientation, Layout>
> = {
  outer: {
    horizontal: { main: 52, side: 48 },
    vertical: { main: 40, side: 60 },
  },
  inner: {
    vertical: { player: 46, other: 54 },
    horizontal: { player: 50, other: 50 },
  },
};

export interface IntervalLayouts {
  outer: Record<Orientation, Layout>;
  inner: Record<Orientation, Layout>;
}

/** Everything the interval page remembers between launches. */
export interface IntervalState extends IntervalLayouts {
  main: Main;
  edge: Edge;
}

const EDGES: readonly Edge[] = ["left", "right", "top", "bottom"];

/** Keeps a layout only when every panel in it has a finite percentage. */
function readLayout(value: unknown, panelIds: readonly string[]): Layout | undefined {
  if (!value || typeof value !== "object") return undefined;

  const source = value as Record<string, unknown>;
  const layout: Layout = {};

  for (const id of panelIds) {
    const size = source[id];
    if (typeof size !== "number" || !Number.isFinite(size)) return undefined;
    layout[id] = size;
  }

  return layout;
}

const OUTER_PANELS = ["main", "side"] as const;
const INNER_PANELS = ["player", "other"] as const;

/**
 * Coerces anything read from disk into the current shape.
 *
 * The persisted file outlives this code: a layout saved by an older build (or
 * a half-written one) must never reach a component missing an axis, so every
 * field is validated here instead of trusted.
 */
export function normalizeIntervalState(value: unknown): IntervalState {
  const state = (value ?? {}) as Partial<IntervalState>;

  return {
    main: state.main === "memo" ? "memo" : "clock",
    edge: EDGES.includes(state.edge as Edge) ? (state.edge as Edge) : "left",
    outer: {
      horizontal:
        readLayout(state.outer?.horizontal, OUTER_PANELS) ??
        { ...DEFAULT_LAYOUTS.outer.horizontal },
      vertical:
        readLayout(state.outer?.vertical, OUTER_PANELS) ??
        { ...DEFAULT_LAYOUTS.outer.vertical },
    },
    inner: {
      horizontal:
        readLayout(state.inner?.horizontal, INNER_PANELS) ??
        { ...DEFAULT_LAYOUTS.inner.horizontal },
      vertical:
        readLayout(state.inner?.vertical, INNER_PANELS) ??
        { ...DEFAULT_LAYOUTS.inner.vertical },
    },
  };
}

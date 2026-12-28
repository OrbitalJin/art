// The interval page's bento arrangement, as data.
//
// The page is built from two nested shadcn `ResizablePanelGroup`s: an outer
// group splits the big tile from the side strip, and the side strip splits its
// two tiles. The separators are styled as 1px grid seams, so the page still
// reads as one edge-to-edge 2×2 grid while remaining resizable. Any of the
// three tiles can hold any slot. Everything that changes when the arrangement
// changes — group orientations, panel order, panel minimums — is derived here
// so the page stays a thin view.

import type { Layout } from "react-resizable-panels";

export type Edge = "left" | "right" | "top" | "bottom";
export type Tile = "clock" | "memo" | "player";
export type Orientation = "horizontal" | "vertical";

/** Where a dragged tile was dropped: an outer edge, or another tile to swap with. */
export type DropTarget =
  | { type: "edge"; edge: Edge }
  | { type: "swap"; tile: Tile };

export const TILE_LABEL: Record<Tile, string> = {
  clock: "Clock",
  memo: "Memo",
  player: "Player",
};

export interface Arrangement {
  /** Axis the big tile and the side strip are split along. */
  orientation: Orientation;
  /** The big tile takes the leading slot (left/top) rather than the trailing one. */
  bigFirst: boolean;
  /** The tile in the big slot. */
  big: Tile;
  /** The two tiles sharing the side strip, in panel order. */
  side: [Tile, Tile];
  /** The side strip splits on the perpendicular axis. */
  sideOrientation: Orientation;
  /** Panel minimums in pixels, each measured along its own group's axis. */
  minSize: { main: number; side: number; sideA: number; sideB: number };
}

interface Size {
  width: number;
  height: number;
}

// Pixel minimums per tile: the size below which the tile's own content breaks.
const TILE_MIN: Record<Tile, { big: Size; side: Size }> = {
  player: {
    big: { width: 300, height: 220 },
    side: { width: 240, height: 132 },
  },
  clock: {
    big: { width: 320, height: 190 },
    side: { width: 220, height: 160 },
  },
  memo: {
    big: { width: 220, height: 150 },
    side: { width: 168, height: 120 },
  },
};

// A panel's minimum is measured along its group's axis.
const along = (size: Size, axis: Orientation) =>
  axis === "horizontal" ? size.width : size.height;

export function arrange(
  big: Tile,
  side: readonly [Tile, Tile],
  edge: Edge,
): Arrangement {
  const orientation: Orientation =
    edge === "left" || edge === "right" ? "horizontal" : "vertical";
  const sideOrientation: Orientation =
    orientation === "horizontal" ? "vertical" : "horizontal";

  const mainMin = TILE_MIN[big].big;
  const sideAMin = TILE_MIN[side[0]].side;
  const sideBMin = TILE_MIN[side[1]].side;

  return {
    orientation,
    bigFirst: edge === "left" || edge === "top",
    big,
    side: [side[0], side[1]],
    sideOrientation,
    minSize: {
      main: along(mainMin, orientation),
      // The side strip must fit whichever of its two tiles is wider along the
      // outer axis.
      side: Math.max(
        along(sideAMin, orientation),
        along(sideBMin, orientation),
      ),
      sideA: along(sideAMin, sideOrientation),
      sideB: along(sideBMin, sideOrientation),
    },
  };
}

/** First paint sizes, per group orientation, keyed by panel id. */
export const DEFAULT_LAYOUTS: Record<
  "outer" | "inner",
  Record<Orientation, Layout>
> = {
  outer: {
    horizontal: { main: 60, side: 40 },
    vertical: { main: 40, side: 60 },
  },
  inner: {
    vertical: { "side-0": 46, "side-1": 54 },
    horizontal: { "side-0": 50, "side-1": 50 },
  },
};

export interface IntervalLayouts {
  outer: Record<Orientation, Layout>;
  inner: Record<Orientation, Layout>;
}

/** Everything the interval page remembers between launches. */
export interface IntervalState extends IntervalLayouts {
  big: Tile;
  side: [Tile, Tile];
  edge: Edge;
}

export type Placement = Pick<IntervalState, "big" | "side" | "edge">;

type Slot = "big" | "side-0" | "side-1";

function slotOf(placement: Placement, tile: Tile): Slot | null {
  if (placement.big === tile) return "big";
  const index = placement.side.indexOf(tile);
  if (index === -1) return null;
  return index === 0 ? "side-0" : "side-1";
}

function setSlot(placement: Placement, slot: Slot, tile: Tile) {
  if (slot === "big") {
    placement.big = tile;
  } else {
    placement.side[slot === "side-0" ? 0 : 1] = tile;
  }
}

function swapTiles(placement: Placement, a: Tile, b: Tile): Placement {
  const from = slotOf(placement, a);
  const to = slotOf(placement, b);
  if (!from || !to || from === to) return placement;
  setSlot(placement, from, b);
  setSlot(placement, to, a);
  return placement;
}

/**
 * Applies a tile drop to the placement, or returns null when the drop leaves
 * the arrangement unchanged.
 *
 * Dropping on an edge moves the tile into the big slot on that edge (the old
 * big tile takes the dragged tile's slot). Dropping on another tile swaps the
 * two slots.
 */
export function dropTile(
  placement: Placement,
  source: Tile,
  target: DropTarget | null,
): Placement | null {
  if (!target) return null;
  if (slotOf(placement, source) === null) return null;

  const next: Placement = {
    big: placement.big,
    side: [placement.side[0], placement.side[1]],
    edge: placement.edge,
  };

  if (target.type === "swap") {
    if (target.tile === source || slotOf(placement, target.tile) === null) {
      return null;
    }
    return swapTiles(next, source, target.tile);
  }

  if (placement.big === source && placement.edge === target.edge) return null;
  swapTiles(next, source, placement.big);
  next.edge = target.edge;
  return next;
}

const TILES: readonly Tile[] = ["clock", "memo", "player"];
const EDGES: readonly Edge[] = ["left", "right", "top", "bottom"];

const isTile = (value: unknown): value is Tile =>
  TILES.includes(value as Tile);

// Keeps the player first, matching the original side strip's panel order.
const DEFAULT_SIDE: Record<Tile, [Tile, Tile]> = {
  clock: ["player", "memo"],
  memo: ["player", "clock"],
  player: ["clock", "memo"],
};

/** Keeps a layout only when every panel in it has a finite percentage. */
function readLayout(
  value: unknown,
  panelIds: readonly string[],
): Layout | undefined {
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
const INNER_PANELS = ["side-0", "side-1"] as const;
const LEGACY_INNER_PANELS = ["player", "other"] as const;

function readInner(value: unknown, orientation: Orientation): Layout {
  const current = readLayout(value, INNER_PANELS);
  if (current) return current;

  // Older saves keyed the side panels by tile role: player first, other second.
  const legacy = readLayout(value, LEGACY_INNER_PANELS);
  if (legacy) return { "side-0": legacy.player, "side-1": legacy.other };

  return { ...DEFAULT_LAYOUTS.inner[orientation] };
}

function readPlacement(
  value: Record<string, unknown>,
): Pick<IntervalState, "big" | "side"> {
  // Older saves named the big tile `main` and only allowed clock or memo.
  const legacyMain =
    value.main === "memo" ? "memo" : value.main === "clock" ? "clock" : null;
  const big: Tile = isTile(value.big) ? value.big : (legacyMain ?? "clock");

  const side = value.side;
  if (Array.isArray(side) && side.length === 2) {
    const [first, second] = side;
    if (
      isTile(first) &&
      isTile(second) &&
      first !== second &&
      first !== big &&
      second !== big
    ) {
      return { big, side: [first, second] };
    }
  }

  return {
    big,
    side: [DEFAULT_SIDE[big][0], DEFAULT_SIDE[big][1]],
  };
}

/**
 * Coerces anything read from disk into the current shape.
 *
 * The persisted file outlives this code: a layout saved by an older build (or
 * a half-written one) must never reach a component missing an axis, so every
 * field is validated here instead of trusted.
 */
export function normalizeIntervalState(value: unknown): IntervalState {
  const state = (value ?? {}) as Record<string, unknown>;
  const { big, side } = readPlacement(state);
  const edge = EDGES.includes(state.edge as Edge)
    ? (state.edge as Edge)
    : "left";
  const outer = state.outer as
    | Partial<Record<Orientation, unknown>>
    | undefined;
  const inner = state.inner as
    | Partial<Record<Orientation, unknown>>
    | undefined;

  return {
    big,
    side,
    edge,
    outer: {
      horizontal:
        readLayout(outer?.horizontal, OUTER_PANELS) ?? {
          ...DEFAULT_LAYOUTS.outer.horizontal,
        },
      vertical:
        readLayout(outer?.vertical, OUTER_PANELS) ?? {
          ...DEFAULT_LAYOUTS.outer.vertical,
        },
    },
    inner: {
      horizontal: readInner(inner?.horizontal, "horizontal"),
      vertical: readInner(inner?.vertical, "vertical"),
    },
  };
}

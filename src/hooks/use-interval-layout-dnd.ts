import { useCallback, useEffect, useRef, useState } from "react";
import type { DropTarget, Edge, Tile } from "@/lib/interval/layout";

interface Options {
  /** The bento's outer container; its padding is the gutter the edges are measured from. */
  containerRef: React.RefObject<HTMLElement | null>;
  /** The floating label the pointer drags along. */
  ghostRef: React.RefObject<HTMLElement | null>;
  onDrop: (source: Tile, target: DropTarget) => void;
}

// How far in from the container's edge the big-slot zones reach.
const EDGE_BAND = 72;
const EDGE_BAND_RATIO = 0.16;

const keyOf = (target: DropTarget | null) =>
  !target
    ? ""
    : target.type === "edge"
      ? `edge:${target.edge}`
      : `swap:${target.tile}`;

function findTarget(
  container: HTMLElement | null,
  x: number,
  y: number,
): DropTarget | null {
  if (!container) return null;
  const bounds = container.getBoundingClientRect();
  if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
    return null;
  }

  // Edge bands take precedence over the tiles they overlap.
  const band = Math.min(
    EDGE_BAND,
    bounds.width * EDGE_BAND_RATIO,
    bounds.height * EDGE_BAND_RATIO,
  );
  const edges: [Edge, number][] = [
    ["left", x - bounds.left],
    ["right", bounds.right - x],
    ["top", y - bounds.top],
    ["bottom", bounds.bottom - y],
  ];
  const [edge, distance] = edges.reduce((best, next) =>
    next[1] < best[1] ? next : best,
  );
  if (distance <= band) return { type: "edge", edge };

  for (const el of container.querySelectorAll<HTMLElement>(
    "[data-interval-tile]",
  )) {
    const rect = el.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      return { type: "swap", tile: el.dataset.intervalTile as Tile };
    }
  }

  return null;
}

/**
 * Pointer drag for the interval bento: a grip lifts its tile, pointer position
 * decides between an edge zone (move to the big slot there) and another tile
 * (swap), and the result is handed back to the page's layout state.
 */
export const useIntervalLayoutDnd = ({
  containerRef,
  ghostRef,
  onDrop,
}: Options) => {
  const [dragging, setDragging] = useState<Tile | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  // If the page unmounts mid-drag, drop the window listeners and reset.
  useEffect(() => () => stopRef.current?.(), []);

  const startDrag = useCallback(
    (tile: Tile, event: React.PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();

      const placeGhost = (x: number, y: number) => {
        const ghost = ghostRef.current;
        if (!ghost) return;
        ghost.style.left = `${x}px`;
        ghost.style.top = `${y}px`;
      };

      let current: DropTarget | null = null;

      function cleanup() {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        stopRef.current = null;
        setDragging(null);
        setTarget(null);
      }

      function onUp() {
        const dropped = current;
        cleanup();
        if (dropped) onDrop(tile, dropped);
      }

      function onCancel() {
        cleanup();
      }

      function move(e: PointerEvent) {
        placeGhost(e.clientX, e.clientY);
        const next = findTarget(containerRef.current, e.clientX, e.clientY);
        if (keyOf(next) === keyOf(current)) return;
        current = next;
        setTarget(next);
      }

      stopRef.current = onCancel;
      setDragging(tile);
      setTarget(null);
      placeGhost(event.clientX, event.clientY);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [containerRef, ghostRef, onDrop],
  );

  return { dragging, target, startDrag };
};

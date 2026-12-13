import { useEffect, useState } from "react";

type Region = "top-left" | "top-right" | "left" | "right";

interface Props {
  region: Region;
  /** How far from the edge the pointer still counts as near. */
  width: number;
  /** How far from the top edge, for the top regions. */
  height?: number;
}

/**
 * True while the pointer sits near one edge of the window. Chrome that floats
 * over the page uses this to stay out of the way until you come for it.
 */
export const usePointerNearEdge = ({ region, width, height = 0 }: Props) => {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const fromRight = region === "top-right" || region === "right";
      const inX = fromRight
        ? event.clientX > window.innerWidth - width
        : event.clientX < width;
      const inY =
        region === "top-left" || region === "top-right"
          ? event.clientY < height
          : true;

      setNear(inX && inY);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [region, width, height]);

  return near;
};

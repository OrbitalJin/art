import { useEffect, useState } from "react";

type Corner = "top-left" | "top-right";

interface Props {
  corner: Corner;
  /** How far from the side edge the pointer still counts as near. */
  width: number;
  /** How far from the top edge the pointer still counts as near. */
  height: number;
}

/**
 * True while the pointer sits inside a box in the given corner. Chrome that
 * floats over the page uses this to stay out of the way until you come for it.
 */
export const usePointerNearCorner = ({ corner, width, height }: Props) => {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const inX =
        corner === "top-left"
          ? event.clientX < width
          : event.clientX > window.innerWidth - width;

      setNear(inX && event.clientY < height);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [corner, width, height]);

  return near;
};

export const SIDECHAT_DOCK_DEFAULT_WIDTH = 308;
export const SIDECHAT_DOCK_MIN_WIDTH = 260;
export const SIDECHAT_DOCK_MAX_WIDTH = 560;

/** Effective upper bound: 560px or half the window, whichever is smaller. */
export const sideChatMaxWidth = (viewportWidth: number): number =>
  Math.min(
    SIDECHAT_DOCK_MAX_WIDTH,
    Math.max(0, Math.floor(viewportWidth * 0.5)),
  );

/**
 * Clamp a dock width to the shared bounds. With a viewport width the maximum
 * also respects half the window; persisted widths normalize without one.
 */
export const clampSideChatWidth = (
  width: number,
  viewportWidth?: number,
): number => {
  const max =
    viewportWidth === undefined
      ? SIDECHAT_DOCK_MAX_WIDTH
      : sideChatMaxWidth(viewportWidth);
  const min = SIDECHAT_DOCK_MIN_WIDTH;
  const safe = Number.isFinite(width) ? width : SIDECHAT_DOCK_DEFAULT_WIDTH;
  if (max < min) return Math.max(0, max);
  return Math.min(max, Math.max(min, Math.round(safe)));
};

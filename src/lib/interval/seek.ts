// Pure seek math shared by the progress slider, the skip controls, and the
// store's request path. Unknown/zero duration is always a safe no-op.

export const SEEK_STEP_SECONDS = 5;
export const SEEK_LARGE_STEP_SECONDS = 10;
export const SKIP_STEP_SECONDS = 10;

export const hasSeekableDuration = (duration: number): boolean =>
  Number.isFinite(duration) && duration > 0;

/** Clamp a target second into `[0, duration]`, or null when unseekable. */
export const clampSeekTime = (
  target: number,
  duration: number,
): number | null => {
  if (!hasSeekableDuration(duration) || !Number.isFinite(target)) return null;
  return Math.min(duration, Math.max(0, target));
};

export const seekTargetFromFraction = (
  fraction: number,
  duration: number,
): number | null => {
  if (!hasSeekableDuration(duration) || !Number.isFinite(fraction)) return null;
  const clampedFraction = Math.min(1, Math.max(0, fraction));
  return clampSeekTime(clampedFraction * duration, duration);
};

export const skipSeekTarget = (
  current: number,
  duration: number,
  delta: number,
): number | null => {
  if (!Number.isFinite(current) || !Number.isFinite(delta)) return null;
  return clampSeekTime(current + delta, duration);
};

/** Keyboard semantics for a horizontal playback position slider. */
export function seekTargetForKey(
  key: string,
  current: number,
  duration: number,
  shiftKey = false,
): number | null {
  if (!hasSeekableDuration(duration)) return null;
  if (key === "Home") return clampSeekTime(0, duration);
  if (key === "End") return clampSeekTime(duration, duration);

  const step = shiftKey ? SEEK_LARGE_STEP_SECONDS : SEEK_STEP_SECONDS;
  if (key === "ArrowLeft") return skipSeekTarget(current, duration, -step);
  if (key === "ArrowRight") return skipSeekTarget(current, duration, step);
  return null;
}

export const formatPlaybackTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

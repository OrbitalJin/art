import { useEffect, useRef, useState } from "react";

/** Short human duration: 4s, 1m 12s, 2m. */
export const formatElapsed = (ms: number): string => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest > 0 ? `${minutes}m ${rest}s` : `${minutes}m`;
};

/**
 * Elapsed time for a live run. It only starts counting while the run is live,
 * so a run loaded from disk (which was never observed) reports no duration
 * instead of a fake one, and the last tick stays as the frozen total.
 */
export const useElapsed = (live: boolean): number | null => {
  const startRef = useRef<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!live) return;
    startRef.current = Date.now();
    const timer = window.setInterval(() => {
      const started = startRef.current;
      if (started !== null) {
        setSeconds(Math.round((Date.now() - started) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [live]);

  return seconds === null ? null : seconds * 1000;
};

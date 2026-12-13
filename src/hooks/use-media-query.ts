import { useEffect, useState } from "react";

/**
 * Subscribes to a media query.
 *
 * Reads the match synchronously on first render: the app never renders on the
 * server, and starting `false` would mount the mobile tree for one frame on a
 * desktop window (and remount anything inside it).
 */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(query).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

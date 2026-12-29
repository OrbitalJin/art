export interface FloatingRailState {
  railOpen: boolean;
  railPinned: boolean;
  railSection: string | null;
}

export type FloatingRailChange = Partial<FloatingRailState>;

/** Open one section as a scrim-backed peek over the page. */
export const railPeek = (section: string): FloatingRailChange => ({
  railOpen: true,
  railPinned: false,
  railSection: section,
});

/** Pin the full stack open without reserving layout width. */
export const railPin = (): FloatingRailChange => ({
  railOpen: true,
  railPinned: true,
});

/** Dismiss whichever rail surface is showing. */
export const railClose = (): FloatingRailChange => ({
  railOpen: false,
  railPinned: false,
});

/**
 * Mod+. and the strip header share one toggle: closed pins the full stack, a
 * peek expands to the full stack, and an already pinned stack closes.
 */
export const railToggle = (
  state: Pick<FloatingRailState, "railOpen" | "railPinned">,
): FloatingRailChange =>
  state.railOpen && state.railPinned ? railClose() : railPin();

/**
 * Clicking a section icon peeks it; clicking the same peeked icon again pins
 * the full stack, and clicking any icon from the pinned stack switches to a
 * peek of that section.
 */
export const railSelect = (
  state: FloatingRailState,
  section: string,
): FloatingRailChange => {
  if (
    state.railOpen &&
    !state.railPinned &&
    state.railSection === section
  ) {
    return railPin();
  }
  return railPeek(section);
};

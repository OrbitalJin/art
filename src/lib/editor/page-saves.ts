/**
 * The journal editor saves on a debounce. Callers that read a page's markdown
 * (export, preview) flush first so they never miss the last keystrokes.
 */
const flushes = new Set<() => void>();

/** Register an editor's pending save. Returns an unregister function. */
export const registerPageFlush = (flush: () => void): (() => void) => {
  flushes.add(flush);
  return () => {
    flushes.delete(flush);
  };
};

/** Persist every editor with edits still inside its debounce window. */
export const flushPageSaves = (): void => {
  for (const flush of flushes) flush();
};

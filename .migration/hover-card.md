# hover-card

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. HoverCard -> Base UI Preview Card with delays moved from Root to Trigger.

## Changed

- `src/components/ui/hover-card.tsx`: `@base-ui/react/preview-card`; `Portal > Positioner > Popup`; arrow/positioning props moved to the positioner; styling refreshed.
- Call sites: `src/components/chat/composer/agent/access-control.tsx` (`openDelay`/`closeDelay` -> `delay`/`closeDelay` on the trigger), `src/components/chat/sidebar/footer.tsx`, `src/components/tasks/board/column.tsx`, `src/components/tasks/board/item/dependencies.tsx`, `src/components/tasks/board/item/task-actions.tsx`.
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- Default open delay is 600ms (was 700ms) where a consumer does not set one; the app sets explicit delays.

## Verify by hand

- Hover the lock icon in a sorted task column: the ordering hint appears after ~200ms and closes on leave.
- Hover the chat context footer progress: card opens after ~200ms, closes ~100ms after leaving.
- Hover the dependencies badge on a task: preview card anchors correctly on the right edge.

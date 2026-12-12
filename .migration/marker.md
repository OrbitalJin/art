# marker

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Slot-based Marker migrated to `useRender`.

## Changed

- `src/components/ui/marker.tsx`: `Slot` -> `useRender` + `mergeProps`; `asChild` -> `render`.
- Chat markers (`src/components/chat/messages/markers/*`, `aborted.tsx`) use the plain element form; no call-site edits.
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- None beyond styling.

## Verify by hand

- A branch-origin marker and the aborted-message marker render with the correct separator layout in chat.

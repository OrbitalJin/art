# popover

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Popover with the Positioner model; Anchor kept as an inert passthrough.

## Changed

- `src/components/ui/popover.tsx`: `Portal > Positioner > Popup`; positioning props destructured and forwarded to the positioner; `PopoverTitle`/`PopoverDescription` are real primitive parts. Radix `PopoverAnchor` has no Base UI equivalent, so `PopoverAnchor` remains exported as an inert passthrough (renders only its children) — flagged.
- Call sites: `src/components/chat/composer/agent/attention.tsx` (`PopoverTrigger render={<button/>}`), `src/components/tasks/dialogs/task-dependencies-popover.tsx`, `src/components/tasks/dialogs/task-due-date-picker.tsx`.
- Leftover scan: clean.

## Left alone

- `PopoverAnchor` is unused in app code; kept only for API compatibility.

## Behavior changes

- Anchoring: a consumer relying on `PopoverAnchor` would lose the anchor (it now renders nothing). None do.
- Positioner collision padding defaults to 5px.

## Verify by hand

- Open the attention popover (top), the due-date picker and the dependency picker: they anchor to their trigger and flip near the viewport edge.
- Click outside and press Escape: both close.

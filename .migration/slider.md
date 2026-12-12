# slider

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Slider with Control/Track/Indicator and edge-aligned thumbs.

## Changed

- `src/components/ui/slider.tsx`: `@base-ui/react/slider`; `Root > Control > Track > Indicator` + `Thumb`, `thumbAlignment="edge"`.
- Call site `src/components/interval/player.tsx`: `onValueChange={([v]) => ...}` widened to handle `number | readonly number[]` before writing the volume.
- Leftover scan: clean.

## Left alone

- No `onValueCommit` or `inverted` usage in the app.

## Behavior changes

- The thumb is 12px with a larger hit area; the fill is an Indicator instead of a Range.

## Verify by hand

- Toggle each switch in settings; thumb animates and state persists.
- Toggle a task checkbox in the calendar view; status updates and the disabled state still blocks while dependencies are open.
- Drag the volume slider: value follows the thumb, store updates, no NaN.

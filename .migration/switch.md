# switch

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Switch with the registry size variants.

## Changed

- `src/components/ui/switch.tsx`: `@base-ui/react/switch`; `data-checked`/`data-unchecked` states, `size` prop (`sm`/`default`), no forwardRef needed.
- Call sites `src/components/settings/tabs/appearance.tsx` and `src/components/settings/tabs/chat.tsx` keep `checked`/`onCheckedChange` (signature gains `eventDetails`).
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- None beyond styling.

## Verify by hand

- Toggle each switch in settings; thumb animates and state persists.
- Toggle a task checkbox in the calendar view; status updates and the disabled state still blocks while dependencies are open.
- Drag the volume slider: value follows the thumb, store updates, no NaN.

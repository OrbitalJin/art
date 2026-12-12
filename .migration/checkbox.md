# checkbox

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Checkbox, lift-and-shift.

## Changed

- `src/components/ui/checkbox.tsx`: `radix-ui` -> `@base-ui/react/checkbox`; registry `IconPlaceholder` resolved to `CheckIcon` from lucide.
- Call site `src/components/tasks/calendar/task-item.tsx` keeps `checked`/`onCheckedChange`; the handler signature widened to `(checked, eventDetails)` and still typechecks.
- Leftover scan: clean.

## Left alone

- No `checked="indeterminate"` usage in the app.

## Behavior changes

- None beyond styling.

## Verify by hand

- Toggle each switch in settings; thumb animates and state persists.
- Toggle a task checkbox in the calendar view; status updates and the disabled state still blocks while dependencies are open.
- Drag the volume slider: value follows the thumb, store updates, no NaN.

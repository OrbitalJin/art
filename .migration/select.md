# select

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Select with List/ScrollArrow parts and `alignItemWithTrigger`.

## Changed

- `src/components/ui/select.tsx`: `@base-ui/react/select`; `Viewport` -> `List`, `ScrollUp/DownButton` -> `ScrollUp/DownArrow`, `ItemIndicator` rendered via `render`, `position` replaced by the `alignItemWithTrigger` positioner prop.
- Call sites: `src/components/settings/tabs/appearance.tsx`, `src/components/settings/tabs/chat.tsx` (x3), `src/components/tasks/dialogs/task-project-selector.tsx`, `src/components/tasks/dialogs/task-urgency-selector.tsx` — removed `position="item-aligned"` (Base default), narrowed the widened `onValueChange(value | null)` before writing to state.
- Leftover scan: clean.

## Left alone

- `src/components/chat/sidebar/header.tsx`, `src/components/journal/sidebar/header.tsx`, `src/components/tasks/board/board.tsx`, `src/pages/tasks.tsx` use `onValueChange` on other components (tabs, command) and were untouched.

## Behavior changes

- `onValueChange` now receives `string | null`; consumers guard against null.

## Verify by hand

- Open a select (theme colour, model, persona, project, urgency): the menu aligns over the trigger.
- Keyboard: Enter opens, Arrow keys move, Enter selects, Escape closes and focus returns.
- Selecting a value updates settings state; no null reaches the store.

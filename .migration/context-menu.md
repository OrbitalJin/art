# context-menu

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Context Menu (Menu anatomy) via the registry wrapper.

## Changed

- `src/components/ui/context-menu.tsx`: rewritten to `@base-ui/react/context-menu`; `Label` -> `GroupLabel`, `ItemIndicator` -> `CheckboxItemIndicator`/`RadioItemIndicator`, `Sub` -> `SubmenuRoot`, `SubTrigger` -> `SubmenuTrigger`, `Content` -> `Portal > Positioner > Popup`.
- App consumers (`src/components/journal/editor/context-menu/*`) use the wrapper names and pass plain children, so no call-site edit was required.
- Leftover scan: clean.

## Left alone

- Journal context-menu contents were not restructured; only the wrapper changed.

## Behavior changes

- `modal` and `Trigger disabled` props are gone in Base UI (unused here). Items close on click as before.

## Verify by hand

- Open a dropdown/context menu with click and keyboard (Enter/Space, ArrowDown).
- Arrow keys move the highlight, typing jumps to a matching item, Escape closes and focus returns to the trigger.
- Confirm items close the menu on click, and the "Delete" item opens its confirm dialog after the menu closes.
- Submenu ("Move to") opens on hover and with ArrowRight.

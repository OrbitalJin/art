# tabs

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Tabs (Tab/Panel); manual activation is now the library default.

## Changed

- `src/components/ui/tabs.tsx`: `@base-ui/react/tabs`; `Trigger` -> `Tab`, `Content` -> `Panel`; `data-[state=...]` classes replaced with `data-active`/presence attributes; exports `tabsListVariants`.
- Consumers (`src/components/settings/settings-dialog.tsx`, `src/components/tasks/board/board.tsx`, `src/pages/tasks.tsx`) pass `value`/`onValueChange` unchanged.
- `src/components/journal/sidebar/header.tsx`: `defaultValue={currentTab}` -> `value={currentTab}`. Base UI warns when an uncontrolled tabs default value changes after mount (the workspace can change from the command palette), so the tabs are now controlled.
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- Activation is MANUAL: arrow keys move focus without switching tabs; Enter/Space activates. Radix defaulted to automatic. Flagged, not patched.
- The `activationMode` prop no longer exists (not used).

## Verify by hand

- Click each settings tab and each board/calendar view toggle: content switches.
- Keyboard: ArrowLeft/Right move between tabs, Enter selects the focused tab.

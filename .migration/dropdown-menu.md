# dropdown-menu

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Menu anatomy; the wrapper also forwards `collisionAvoidance` for the two composer menus that disabled collisions.

## Changed

- `src/components/ui/dropdown-menu.tsx`: rewritten to `@base-ui/react/menu` (Portal > Positioner > Popup, `GroupLabel`, `SubmenuRoot`, `SubmenuTrigger`, split item indicators). Added `collisionAvoidance` to the content props so `avoidCollisions={false}` could be expressed as `{ side: "none", align: "none", fallbackAxisSide: "none" }`.
- Call sites converted (`asChild` -> `render`, `onSelect` -> `onClick`, `data-[state=open]` -> `data-popup-open`): `src/components/chat/composer/agent/configure-menu/configure-menu.tsx`, `src/components/chat/composer/model-select.tsx`, `src/components/chat/composer/persona-select.tsx`, `src/components/chat/composer/web-menu.tsx`, `src/components/chat/sidebar/session/item.tsx`, `src/components/journal/sidebar/page/item.tsx`, `src/components/journal/sidebar/page/tag/filter-dropdown.tsx`, `src/components/tasks/board/column.tsx`, `src/components/tasks/project-actions.tsx`, `src/layout/chrome.tsx`.
- `configure-menu.tsx`, `model-select.tsx`, `web-menu.tsx`: `--radix-dropdown-menu-content-available-height` -> `--available-height`.
- `src/layout/chrome.tsx` and `src/components/tasks/board/column.tsx`: moved the bare `DropdownMenuLabel` inside a `DropdownMenuGroup`; Base UI throws `MenuGroupContext is missing` for a group label rendered outside a group.
- Leftover scan: no `radix-ui`/`@radix-ui` and no `--radix-` variables in these files.

## Left alone

- `src/components/chat/composer/stash/*` dropdowns only compose the wrapper; no prop changes were needed.

## Behavior changes

- Checkbox/radio items would no longer close on click by default (none used in app).
- `loopFocus` defaults to true in Base UI where Radix defaulted to false.

## Verify by hand

- Open a dropdown/context menu with click and keyboard (Enter/Space, ArrowDown).
- Arrow keys move the highlight, typing jumps to a matching item, Escape closes and focus returns to the trigger.
- Confirm items close the menu on click, and the "Delete" item opens its confirm dialog after the menu closes.
- Submenu ("Move to") opens on hover and with ArrowRight.

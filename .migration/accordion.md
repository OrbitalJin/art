# accordion

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Accordion with Panel-based content; no app consumers, wrapper only.

## Changed

- `src/components/ui/accordion.tsx`: rewritten to `@base-ui/react/accordion`. `Content` -> `Panel`; content animates via `--accordion-panel-height` with `data-starting-style`/`data-ending-style`; trigger `disabled:*` -> `aria-disabled:*`; trigger chevron is now a single `ChevronDownIcon` that rotates; refresh picked up newer paddings and `not-last:border-b`.
- Leftover scan: `grep -n "radix-ui\|@radix-ui" src/components/ui/accordion.tsx` -> no matches.

## Left alone

- No application file imports `Accordion`, so no call sites changed.

## Behavior changes

- `type="single" | "multiple"` and `collapsible` no longer exist; Base UI always uses array values with a `multiple` flag (no usage in this repo to update).

## Verify by hand

- Open a dropdown/context menu with click and keyboard (Enter/Space, ArrowDown).
- Arrow keys move the highlight, typing jumps to a matching item, Escape closes and focus returns to the trigger.
- Confirm items close the menu on click, and the "Delete" item opens its confirm dialog after the menu closes.
- Submenu ("Move to") opens on hover and with ArrowRight.

# tooltip

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Tooltip with Provider/Positioner/Popup; delay props moved.

## Changed

- `src/components/ui/tooltip.tsx`: `@base-ui/react/tooltip`; `Portal > Positioner > Popup`; `TooltipProvider` `delayDuration` -> `delay`; `Tooltip` no longer auto-wraps a provider; Content accepts `side`/`align`/`alignOffset` forwarded to the positioner; arrow positioning classes added.
- Consumer triggers converted to `render` in: `src/components/chat/messages/assistant.tsx`, `src/components/chat/messages/user.tsx`, `src/components/chat/composer/composer.tsx`, `src/components/chat/composer/jump-select.tsx`, `src/components/chat/composer/stash/stash-save-button.tsx`, `src/components/chat/composer/persona-select.tsx`, `src/components/chat/composer/web-menu.tsx`, `src/components/chat/sidebar/session/item.tsx`, `src/components/chat/sidebar/footer.tsx`, `src/components/journal/sidebar/footer.tsx`, `src/components/tasks/board/column.tsx`, `src/components/tasks/board/item/task-actions.tsx`, `src/components/tasks/dependency-indicator.tsx`, `src/components/ui/floating-sidebar.tsx`, `src/components/ui/static-sidebar.tsx`, `src/pages/journal.tsx`, `src/pages/tasks.tsx`.
- Leftover scan: clean.

## Left alone

- `src/pages/journal.tsx` wraps its custom `PillButton` in `<span className="inline-flex">` via `render` because `PillButton` does not forward refs.

## Behavior changes

- `disableHoverableContent` is now `disableHoverablePopup` (unused). The default `sideOffset` is 4.

## Verify by hand

- Hover a composer icon: tooltip appears above with the arrow centred; it disappears on leave.
- Focus the same control with Tab: tooltip shows; Escape hides it.
- Check the Kbd chips inside tooltips (Alt+S / Alt+T / Ctrl+F) render on the dark bubble.

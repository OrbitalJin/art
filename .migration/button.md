# button

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Real `@base-ui/react/button` primitive replaces the Slot/asChild wrapper.

## Changed

- `src/components/ui/button.tsx`: now `ButtonPrimitive` from `@base-ui/react/button`; `asChild` removed in favour of `render`; `data-variant`/`data-size` attributes dropped.
- Consumers converted from `<XTrigger asChild><Button/></XTrigger>` to `<XTrigger render={<Button/>}>`: `src/components/chat/messages/assistant.tsx`, `src/components/chat/messages/user.tsx`, `src/components/chat/composer/jump-select.tsx`, `src/components/chat/composer/composer.tsx`, `src/components/chat/composer/stash/stash-save-button.tsx`, `src/components/chat/composer/persona-select.tsx`, `src/components/chat/composer/web-menu.tsx`, `src/components/chat/sidebar/session/item.tsx`, `src/components/chat/sidebar/footer.tsx`, `src/components/journal/sidebar/footer.tsx`, `src/components/journal/sidebar/page/item.tsx`, `src/components/journal/sidebar/page/tag/filter-dropdown.tsx`, `src/components/tasks/board/column.tsx`, `src/components/tasks/board/item/task-actions.tsx`, `src/components/tasks/dialogs/task-due-date-picker.tsx`, `src/components/tasks/project-actions.tsx`, `src/components/settings/settings-dialog.tsx`, `src/components/settings/tabs/chat.tsx`, `src/components/ui/floating-sidebar.tsx`, `src/components/ui/static-sidebar.tsx`, `src/layout/chrome.tsx`.
- Leftover scan: no `radix-ui`/`@radix-ui` in `button.tsx` or any file above.

## Left alone

- `src/components/chat/composer/web-menu.tsx` and `persona-select.tsx` keep their `<div className="relative inline-block">` wrapper, now supplied through `render`.

## Behavior changes

- `asChild` is gone: any new call site must use `render`.

## Verify by hand

- Click every icon button in the composer, sidebar and chrome: hover, focus ring and disabled states look unchanged.
- Keyboard: Tab to a tooltip-wrapped icon button, Enter activates it.

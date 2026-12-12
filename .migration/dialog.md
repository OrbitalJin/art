# dialog

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Dialog with Backdrop/Popup and the new footer/close affordances.

## Changed

- `src/components/ui/dialog.tsx`: `Overlay` -> `Backdrop`, `Content` -> `Popup`; the close button renders a ghost `Button` through `render`; `DialogFooter` gained the inset/border treatment; `DialogTitle` uses `font-heading`.
- Call sites: `src/components/chat/messages/user.tsx` (`DialogTrigger render={children as ReactElement}`), `src/components/journal/editor/context-menu/link-dialog.tsx`, `src/components/interval/timer.tsx` (`DialogTrigger render={settingsTrigger}`), `src/components/tasks/dialogs/project.tsx`, `src/components/tasks/dialogs/task.tsx`.
- `src/components/chat/composer/stash/template-dialog.tsx`: radix `onPointerDownOutside`/`onEscapeKeyDown` replaced by `disablePointerDismissal` on the root plus an `onOpenChange` cancel when `details.reason === "escape-key"`.
- Leftover scan: no `radix-ui`/`@radix-ui` in these files.

## Left alone

- `src/components/interval/timer.tsx` keeps a vaul `DrawerTrigger asChild` for the mobile layout; only its desktop `DialogTrigger` was migrated.

## Behavior changes

- Restored the project's dialog width and footer shape: the registry base variant ships `sm:max-w-sm` and an inset `-mx-4 -mb-4 ... bg-muted/50` footer. The app's dialogs (settings, stash, task, project) were designed for `sm:max-w-lg` and their own footer chrome, so the width was restored to `sm:max-w-lg` and `DialogFooter` reverted to the plain `flex ... justify-end` row (the `showCloseButton` option is kept).

- Content styling changed with the registry refresh (rounded-xl, ring instead of border, tighter padding).
- `onOpenAutoFocus`/`onCloseAutoFocus` map to `initialFocus`/`finalFocus` if ever needed; no usages here.

## Verify by hand

- Open each dialog (settings, task, project, stash template, image preview) with mouse and keyboard.
- Confirm focus moves into the dialog on open and returns to the trigger on close.
- Press Escape and click the backdrop: dialogs close; the stash template dialog ignores both (by design).
- Tab through the close button and footer buttons; no focus escapes the popup.

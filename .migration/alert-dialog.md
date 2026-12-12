# alert-dialog

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Alert Dialog with Backdrop/Popup; Action keeps Radix close-on-action semantics.

## Changed

- `src/components/ui/alert-dialog.tsx`: `Overlay` -> `Backdrop`, `Content` -> `Popup`, `Cancel` -> `Close`. Base UI has no `Action` part, so `AlertDialogAction` is a `Close` that renders the `Button` — preserving the previous close-on-action behavior every call site depends on.
- Call sites: `src/components/interval/playlist.tsx`, `src/components/tasks/board/item/task-actions.tsx`, `src/components/settings/settings-dialog.tsx`, `src/components/settings/tabs/chat.tsx`, `src/components/chat/messages/user.tsx` — `AlertDialogTrigger asChild` -> `render={<Button />}`; the nested trigger in `user.tsx` chains `render` through `AlertDialogTrigger` into the `Button`.
- Leftover scan: no `radix-ui`/`@radix-ui` in these files.

## Left alone

- `drawer.tsx` still uses vaul for the mobile timer settings sheet (see project.md).

## Behavior changes

- Restored widths/footer: the base variant shipped `data-[size=default]:sm:max-w-sm`, a `max-w-xs` cap on default content and an inset footer; reverted to the project's `data-[size=default]:sm:max-w-lg`, `max-w-[calc(100%-2rem)]` and the plain footer row so confirm dialogs keep their previous size.

- Initial focus: Radix focused `Cancel`; Base UI focuses the first tabbable element. Not re-wired — flagged; dialogs still trap focus.
- `Action` is not a primitive: a consumer that needs to keep the dialog open on click must control `open` itself (none do today).

## Verify by hand

- Open each dialog (settings, task, project, stash template, image preview) with mouse and keyboard.
- Confirm focus moves into the dialog on open and returns to the trigger on close.
- Press Escape and click the backdrop: dialogs close; the stash template dialog ignores both (by design).
- Tab through the close button and footer buttons; no focus escapes the popup.

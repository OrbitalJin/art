# sheet

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Sheet (Dialog) with Backdrop/Popup and transition-based slide animations.

## Changed

- `src/components/ui/sheet.tsx`: `@base-ui/react/dialog`; `Overlay` -> `Backdrop`, `Content` -> `Popup`; slide animations rewritten with `data-starting-style`/`data-ending-style` and per-side translate; the close button uses `Button` via `render`.
- No application consumer renders `Sheet` today; the work is wrapper-only.
- Leftover scan: clean.

## Left alone

- `drawer.tsx` remains on vaul (see project.md).

## Behavior changes

- SheetContent backdrop is lighter (`bg-black/10` + backdrop blur) per the registry refresh.

## Verify by hand

- Open each dialog (settings, task, project, stash template, image preview) with mouse and keyboard.
- Confirm focus moves into the dialog on open and returns to the trigger on close.
- Press Escape and click the backdrop: dialogs close; the stash template dialog ignores both (by design).
- Tab through the close button and footer buttons; no focus escapes the popup.

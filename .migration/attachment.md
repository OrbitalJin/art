# attachment

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI chat Attachment refreshed; Slot-based trigger moved to `useRender`.

## Changed

- `src/components/ui/attachment.tsx`: `Slot` -> `useRender` + `mergeProps`; `AttachmentTrigger` `asChild` prop -> `render` prop. The composed parts keep their API.
- The composer (`src/components/chat/composer/composer.tsx`) composes those parts without `asChild`, so no call-site change was needed.
- Leftover scan: no `radix-ui`/`@radix-ui` in the file.

## Left alone

- No app code uses `AttachmentTrigger`, so its `asChild` -> `render` change required no consumer edits.

## Behavior changes

- None beyond styling.

## Verify by hand

- Add an image and a file to the composer: cards render with type icon, title, description and actions.
- Retry/remove actions fire; hover states still switch to the muted background.

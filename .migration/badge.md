# badge

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Slot-based polymorphic Badge migrated to `useRender` and refreshed to the latest variants.

## Changed

- `src/components/ui/badge.tsx`: `@radix-ui/react-slot` -> `@base-ui/react/use-render` + `mergeProps`; `asChild` -> `render`. New registry variants (`ghost`, `link`) and updated destructive/outline classes.
- Consumers (`src/components/tasks/board/item/dependencies.tsx`, chat markers) use the default `span` form and needed no edits.
- Leftover scan: clean.

## Left alone

- `Badge` call sites only pass `variant`/`className`; nothing uses `asChild`.

## Behavior changes

- Default height is now fixed at `h-5` and destructive uses a tinted background; purely visual.

## Verify by hand

- Check the "Blocked"/"Ready" badge on a task dependency card and badges in chat markers: padding, radius and colours are right in light and dark themes.

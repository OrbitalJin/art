# separator

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Separator callable primitive; `decorative` dropped.

## Changed

- `src/components/ui/separator.tsx`: `@base-ui/react/separator`; `Root` -> callable `Separator`; `decorative` prop removed; styling refreshed (`data-horizontal`/`data-vertical`).
- Consumed by `src/components/ui/field.tsx` internally; no app call sites.
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- Base UI always renders with separator semantics; no decorative option.

## Verify by hand

- Field separators render as a 1px line and stack correctly in horizontal/vertical layouts.

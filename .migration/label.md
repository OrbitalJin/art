# label

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI has no Label primitive; the wrapper is a native `<label>`.

## Changed

- `src/components/ui/label.tsx`: `radix-ui` Label -> plain `<label>` with the same classes and `data-slot`.
- Composed by `src/components/ui/field.tsx`; no direct app consumer changes needed.
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- None beyond styling.

## Verify by hand

- Click a label in a form (field labels in the task/stash dialogs): focus moves to the associated input.
- Disabled/peer-disabled styling still applies.

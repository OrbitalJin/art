# collapsible

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Collapsible; content is now the `Panel` part.

## Changed

- `src/components/ui/collapsible.tsx`: `@base-ui/react/collapsible`; `CollapsibleContent` -> `Panel`, `CollapsibleTrigger` -> `Trigger`.
- `src/components/ui/trace.tsx` (built on Collapsible) was refreshed with the base variant: `--collapsible-panel-height` transition and `Omit<..., "asChild">` removed.
- Leftover scan: clean.

## Left alone

- `Collapsible` is only consumed by `trace.tsx`.

## Behavior changes

- Opening/closing animates with a height transition instead of the radix keyframes.

## Verify by hand

- Expand and collapse an assistant trace: content slides open smoothly and the chevron rotates.
- Keyboard: Tab to the trace trigger, Enter toggles it.

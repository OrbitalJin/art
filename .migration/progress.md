# progress

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Progress with Track/Indicator parts; the primitive computes the fill.

## Changed

- `src/components/ui/progress.tsx`: `@base-ui/react/progress`; root renders `ProgressTrack` + `ProgressIndicator`, and also exports `ProgressTrack`, `ProgressIndicator`, `ProgressLabel`, `ProgressValue`.
- `src/components/chat/sidebar/footer.tsx`: colour overrides now target `[data-slot=progress-indicator]` (the old `[&>div]` hit the new track).
- `src/components/update/update-tab.tsx` and `src/components/interval/player.tsx`: height/width classes moved to the track where needed.
- Leftover scan: clean.

## Left alone

- Nothing related was skipped.

## Behavior changes

- Track is 4px (`h-1`) and rounded; the manual `translateX` transform is gone — the value is applied by the primitive.

## Verify by hand

- Chat context footer: the bar grows to the right and turns amber/red near the limit.
- Update tab and the music player bar track download/volume progress.

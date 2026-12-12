# scroll-area

2026-12-12 — golden pair via the shadcn CLI (base-nova registry), applied as a whole-project wrappers + consumer sweep. Base UI Scroll Area with Scrollbar/Thumb renames; the project scrollbar customization is preserved.

## Changed

- `src/components/ui/scroll-area.tsx`: `@base-ui/react/scroll-area`; `ScrollAreaScrollbar`/`ScrollAreaThumb` -> `Scrollbar`/`Thumb`. Kept the project customization: hidden scrollbar by default (`scrollbar` prop opts in) and the `scroll-fade-y` viewport treatment.
- Call sites: `src/components/chat/sidebar/session/list.tsx`, `src/components/journal/sidebar/page/list.tsx`, `src/components/update/changelog-tab.tsx` — the radix-specific selector `[&>[data-radix-scroll-area-viewport]>div]` became `[&>[data-slot=scroll-area-viewport]>div]`.
- Leftover scan: no `data-radix` or `radix-ui` references remain in these files.

## Left alone

- Nothing related was skipped.

## Behavior changes

- The viewport DOM is Base UI's own element; consumers only rely on the documented `data-slot` selector.

## Verify by hand

- Scroll the session list, journal page list and changelog: content scrolls with edge fades and no visible scrollbar.
- Tooltip triggers inside sidebar items still anchor to the right element.

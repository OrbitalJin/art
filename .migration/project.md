# project

2026-12-12 — whole-project Radix -> Base UI migration plus a refresh of every shadcn component to the current `base-nova` registry.

## Changed

- `components.json`: style `radix-nova` -> `base-nova`.
- `package.json` / `bun.lock`: removed `radix-ui` and every `@radix-ui/*` package; `@base-ui/react` is the primitive layer, `vaul` stays for the drawer.
- All 23 Radix wrappers in `src/components/ui` were replaced with the current `base-nova` registry files (see each component report), and every other shadcn component in the directory was refreshed to the same registry version (`calendar`, `command`, `field`, `input`, `input-group`, `kbd`, `message`, `message-scroller`, `skeleton`, `spinner`, `textarea`, `trace`).
- App-code sweep: 45 `asChild` call sites -> `render`, 13 menu-item `onSelect` -> `onClick`, `data-[state=open]` -> `data-popup-open`, `--radix-*` CSS variables -> `--available-height`, `data-radix-scroll-area-viewport` -> `[data-slot=scroll-area-viewport]`, select `position` removed, select/slider `onValueChange` hardened against `null`/arrays.
- The refreshed cmdk `CommandDialog` no longer wraps its children in `<Command>` (current registry docs expect the caller to), so `src/components/command.tsx` and `src/components/journal/command.tsx` now wrap their contents in `<Command>` (imported as `CommandRoot` because both files export their own `Command`). `src/components/chat/composer/jump-select.tsx` already did.
- `src/components/journal/sidebar/header.tsx`: workspace Tabs are controlled (`value`) so external workspace changes do not mutate an uncontrolled default. `src/layout/chrome.tsx` and `src/components/tasks/board/column.tsx`: `DropdownMenuLabel` moved inside a `DropdownMenuGroup` (Base UI requires group context).
- `src/components/ui/message-scroller.tsx`: the registry viewport ships `scrollbar-thin scrollbar-gutter-stable`; swapped back to `scrollbar-none` so the chat transcript keeps the app's scrollbar-less look.
- `src/lib/utils` still re-exports `cn` from `cnfast`; registry files shipping `import { cn } from "cn"` were normalized to `@/lib/utils`.

## Left alone

- `src/components/ui/sonner.tsx`: sonner is not Radix, and the new registry file depends on `next-themes`, which this app does not use (it has its own theme context and custom toast colours). Kept the existing wrapper.
- `src/components/ui/drawer.tsx`: still on vaul. Moving a drawer to Base UI is an opt-in vaul migration, not part of a Radix migration; its two `asChild` call sites in `src/components/interval/timer.tsx` remain.
- `src/components/ui/command.tsx` and `calendar.tsx` were refreshed from the registry but still wrap cmdk and react-day-picker (not Radix).
- `src/components/ui/code-block.tsx`, `floating-sidebar.tsx`, `static-sidebar.tsx`, `suggestion-list.tsx` are project-specific compositions (no registry origin); only their trigger call sites changed.
- `vite.config.ts` had an unrelated local modification and was not touched.

## Behavior changes

- Tabs now use Base UI's manual activation (arrow keys move focus, Enter/Space activates).
- Tooltip/HoverCard open delays move to the trigger; defaults drop slightly where the app does not set them.
- AlertDialog initial focus is the first tabbable element instead of Cancel.
- Menu checkbox/radio items would not close on click by default (unused in app).
- Dialog/Popover/Card dismissals flow through `onOpenChange(open, eventDetails)` reasons.

## Verify by hand

- Run `bun run dev` and walk the four surfaces: chat (composer menus, tooltips, attention popover, context footer), journal (sidebar menus, tag filter, link dialog), tasks (board menus, task dialogs, pickers, calendar checkbox), settings (selects, switches, reset alert, delete-history alert).
- Check keyboard flows for menus/selects/dialogs and that focus returns to triggers on close.
- Confirm the timer's mobile drawer still works (vaul) and that the music player slider updates volume.

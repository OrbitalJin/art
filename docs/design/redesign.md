# Reimagining Art's work surface

One surface for asking and acting. A context rail that shows state instead of
hiding it in menus. A work ledger that makes tool activity auditable.

Plan + implementation notes. The merge, the context rail (session and page),
the work ledger, inline approvals, and scope markers are in the app; the
remaining settings cleanup is not yet.

---

## 1. Problems with what exists

1. **The prompt field does four jobs** — writing, agent status, tool config, and
   approval. Seven icons of equal weight share one row.
2. **Chat and agent are two apps.** Separate routes (`/session/:type`), sidebar
   tabs, `Ctrl+Tab`, two default model settings, and duplicated composer
   branches. The user has to choose a mode before knowing what the task needs.
3. **Approvals appear far from their cause** — a card above the composer, while
   the call that triggered it is buried in the transcript.
4. **Every tool row looks the same**, so a `read_file` and a `write_file` that
   rewrote your data are visually identical.
5. **Agent state has no home.** Plan, tools, folders, access, sources, budget are
   spread across a 32px strip, a popover, a hover card, and the session list
   footer.
6. **Journal has no context** — no outline, tags, usage history, or stats.
7. **Two attention signals compete** while only one is actionable.

---

## 2. The idea

**The composer is a desk. The rail is the shelf. There is one desk.**

- Writing happens on a quiet surface: field, attachments, a read-only scope
  readout, send.
- Everything the surface is "holding" — model, persona, tools, folders, access,
  plan, approvals, sources, budget — lives in the rail, visible instead of
  nested in dropdowns.
- Chat and agent are **not modes**. They are the same surface with different
  scope. Asking with no tools in scope behaves exactly like chat; the moment a
  folder or a tool is in scope, the surface can act.

---

## 3. One surface: merging chat and agent

### Stance comes from scope

Every session has one shape: `model + persona + tools + folders + access`. There is
no `type`. What the surface can do is defined by what is in scope, and the dock
readout states it plainly:

```
Monet                                  (no tools: it can only answer)
Monet · 3 tools      Read only         (can read, cannot change anything)
Voltaire · 6 tools   Ask to write      (can change things, with approval)
```

That readout replaces the mode switch. It cannot disagree with the rail because
both read the same fields.

### What disappears

- Routes `/session/:type` → `/session/:sessionId?`, plus a redirect from the old
  paths.
- Sidebar Chat/Agent tabs, the `Ctrl+Tab` mode switch, the two nav states.
- `isAgent` branches in the composer (placeholder, persona visibility).
- `AgentBar`, `AgentAttention`, `ConfigureMenu`, `AccessControl` hover card,
  `EnabledTools`, `WebMenu`, `ToolActivity`, `PendingQueue` in the composer.
- `SessionType`, `defaultGroups(type)`, `defaultAgentModel`. One default model,
  one default group map, one default access mode.

### What must not change

Merging must not widen permission. A new session is **read-only by default**;
adding a folder or enabling a tool never grants writes. Writes stay gated by the
access mode and by approval. The rail states the rule in one sentence next to
the control: *Reads run freely. Every write pauses here for your approval.*

### Scope changes are journaled

When scope changes mid-session, it appears in the timeline as a quiet marker,
not a toast:

```
▤  analysis/ added to scope            3 files · writes ask first   12:31
```

This is what makes a merged surface auditable: you can scroll back and see
exactly why the agent had access to something. Scope edits made while a run is
streaming apply to the next turn; the marker records the moment.

### Migration

Old sessions keep `folders`, `groups`, `accessMode`, `persona`, `modelId`. Drop
`type`; a stored `type: "agent"` is already represented by its groups. Settings
merge `defaultAgentModel` into `defaultModel`. Nothing else on disk moves.

---

## 4. Principles

1. **One home for state.** No live agent state inside the prompt field.
2. **Writing is quiet, instruments are precise.** Prose gets air; controls get
   hairlines, tight radii, mono readouts.
3. **Differentiate by consequence, not by name.** A tool row's weight is decided
   by what it did to your data.
4. **Attention has one color.** Ochre means a human is required. Nothing else may
   use it. Ultramarine = selection/focus. Verdigris = execution. Madder =
   destructive.
5. **The rail is one object.** Session and page share the shell, disclosure
   grammar, and collapse behavior.

### Pigments

Art is a studio, so the accent language is painters' pigments. All four bind to
theme tokens so every theme keeps working; only `--primary`'s hue changes.

| Role | Pigment | Token | Used for |
| --- | --- | --- | --- |
| In play | Ultramarine | `--primary` / `--ring` | selection, focus, active step |
| Needs you | Ochre | `amber-500` | pending approval, question, confirm dot |
| Executing / done | Verdigris | `emerald-500` | running LED, completed steps, approved |
| Destructive | Madder | `--destructive` | delete, errors, reject |

---

## 5. Type + space

- Geist for UI and prose. Geist Mono only for machine values: paths, tool verbs,
  token counts, durations, diff gutters, keycaps.
- Prose 15px / 1.7, measure capped at 68ch.
- Rail: 11.5px labels, 10.5px mono readouts, 12px rows, 34px disclosures.
- Section labels sentence case over a hairline. No tracked-out all-caps.
- 4px grid. Heights: 28 readout, 30 ledger row, 34 disclosure, 44 page row.
- Radii by hierarchy: 6 instrument, 10 panel, 12 approval, full LED only.

---

## 6. Layout

```
┌────────────┬──────────────────────────────────────┬───────────────┐
│ Sessions   │  BGC deposits and the sales export   │ Session       │
│ (existing) │                                      │ ───────────   │
│            │              ┌─────────────────────┐ │ ● Needs you 1 │
│            │              │ Tidy up my folder…  │ │ Plan    3 / 5 │
│            │              └─────────────────────┘ │ Model  Voltaire│
│            │  ▤ analysis/ added to scope   3 files │ Persona       │
│            │  ● Worked 22s · 3 files · 1 renamed   │ Tools   6 on  │
│            │  ┃ ○ List   analysis/          3 files│ Folders       │
│            │  ┃ ● Rename sales_march.csv    waiting│ Access        │
│            │  ┃   ┌ Needs your approval ─────────┐│ Sources   4   │
│            │  ┃   │ [3 renames]  Reject  Approve  ││ Budget  2.3%  │
│            ├──────────────────────────────────────┤│               │
│            │ ◉ Waiting…            Voltaire · 6t ↑││               │
│            │ Ask, or give the agent a task…        ││               │
└────────────┴──────────────────────────────────────┴───────────────┘
```

- Left sidebar 240px, a panel-mix card inset 8px: new session + collapse, a
  filled search row, one time group at a time, and a foot line for sessions
  waiting on you. Every row carries a 6px marker: emerald running, ochre
  waiting, quiet grey idle, so titles line up down the column.
- Dock is a closed card inset from the column: 1px rule, 10px radius, panel mix,
  8px of sheet below it.
- Rail is a floating 288px card (308px as a peek) beside a 44px strip, hanging
  below the window chrome. It never reserves layout width; the peek dims the
  thread and `⌘.` pins the stack.
- Below 1280 the rail starts collapsed. Below 1024 it becomes a sheet.
- `Mod+.` rail · `Mod+Shift+.` needs-you · `Ctrl+Tab` now switches to the
  previous session instead of changing mode.

---

## 7. The dock

Only what is true renders.

1. **Live strip** (active runs only): LED, state verb, current step in mono, stop.
   When waiting, the strip opens the rail at Needs you.
2. **Attachment shelf.** Flat tiles, no glass.
3. **Writing surface.** Auto-grows 52→200px. Placeholder reflects scope:
   `Ask anything…` with no tools, `Ask, or give the agent a task…` once something
   is in scope.
4. **Readout row.** Left: attach, model, and `n tools` — the tool segment only
   exists when something is in scope, so a plain chat says nothing about tools
   rather than "0 tools". Right: send.
   - Readout is read-only. Plain segments separated by engraved 1px rules, no
     pills. Clicking opens the rail at that section.
   - Access is not in the dock. The rail's lock icon carries the mode: verdigris
     read-only, ochre confirm, madder autonomous.
   - Send and stop share a footprint. Disabled send is an outline, never a
     mystery: the reason lives in a tooltip on a wrapper.

The dock is a **closed card**, not the tail of the transcript: 10px radius, 1px
rule, the lifted panel mix, inset from the sheet with a 8px gap below. The live
strip and the field live inside it. Slash, stash, and journal hints sit on the
placeholder's line at the right of the field, so an empty composer still shows
what it accepts without adding a row.

Removed from the dock: mode switch, persona menu, web menu, configure, access
toggle, tool chips, approval cards, stash button (moves to `@`), jump search
(stays on `Mod+F`).

---

## 8. Work ledger

A run of calls is one block with a spine.

**Header:** `Worked for 1m 12s · 4 steps · 1 file changed`. While running:
`Working · step 2 of 4`. Read-only runs collapse after completion; runs that
contained a mutation stay expanded.

**Rows** (30px):

```
┃ ○  Read    sales_sorted.csv                    40 rows
┃ ●  Rename  sales_march.csv → 2026-03-04-…     waiting
```

- Verb 11.5px medium, object mono 10.5px, consequence right.
- Node on the spine encodes consequence: hollow read, filled write, ochre ring
  waiting, verdigris running, madder error.
- Consequence comes from the tool registry (`read | write | ask | result`,
  `danger?`), not from the component.
- `Review` expands an inline diff well: `bg-muted/25`, mono 10.5px, +/− gutters,
  40-line cap.
- `result` tools keep their structured cards. `ask` tools never become rows.

---

## 9. Approval

One component, two densities (inline in the ledger, compact in the rail).

1. Ochre LED + "Needs your approval" + consequence chip + time.
2. One sentence of intent in plain language, built from the tool's renderer.
3. Evidence: the tool's own preview, clamped, with "Show full request".
4. Scope line: `~/Documents/analysis` → approve once / all writes in this folder
   this session.
5. `Reject` / `Approve`, with `⌘⏎` / `⌘⌫`. Destructive tools switch the whole card
   and the verb to madder ("Keep it" / "Delete file").
6. Resolved collapses to a 32px stamped row, still expandable. No toast.

Ask-user reuses the shell in a neutral tone; options are 44px rows with a chosen
state, and "Type your own…" is the last row rather than a field below.

---

## 10. The Context Rail

One shell. Session and page are two section sets. The rail is a stack of
**disclosures**, not a stack of cards: a 34px row with icon, label, live summary,
and chevron. Content expands inline — no popovers, no hover cards, no nested
menus. Status sections (Needs you, Plan) auto-open; settings sections remember
their state; one settings section is open at a time.

**Peek, then pin.** The resting rail is a 44px strip, vertically centered on
the right edge, clear of the navigation pill and the composer. Clicking a strip
icon opens that one section as a **peek**: a 308px card beside the strip,
centered on the same axis, with the thread dimmed behind it. `Esc` or the
dimmed thread closes it; the strip stays visible so another section is one
click away. The peek expands to the full 288px stack three ways: its header
expand control, the same strip icon again, or `⌘.`. The rail never reserves a
column, so the thread keeps its width until you open something. Strip icons
carry state where it matters: the lock is tinted by the access mode, so a closed
rail still says whether writes run, ask, or never happen.

### Session sections

| Section | Closed summary | Open |
| --- | --- | --- |
| **Needs you** | — (auto-open, count) | approval/question queue, oldest first, pager |
| **Plan** | `3 of 5 · Append due_date…` | checklist, current step marked |
| **Model** | `Voltaire · 1M` | 3 rows with descriptions and context size |
| **Persona** | `Reflective` | 3 rows with descriptions |
| **Tools** | `6 on · Files, Web` | grouped switches with descriptions |
| **Folders** | `analysis/` | paths, remove, add folder |
| **Access** | `Ask to write` (tinted dot) | 3 segments + one sentence explaining it |
| **Sources** | `4` | files, links, notes used this turn |
| **Budget** | `2.3%` | bar, tokens in/out, warn at 70% |

### Page sections

| Section | Closed summary | Open |
| --- | --- | --- |
| **Contents** | `4 headings` | H1–H3 outline, active heading marked |
| **Used in** | `2` | sessions that attached this page (`message.refs`) |
| **Related** | `2` | pages sharing 2+ tags |
| **Tags** | `3` | tag chips, click to filter the sidebar |
| **Details** | `1,448 words` | words, chars, reading time, created/updated |

No page→page backlinks until pages can link to each other; today the
`[[journal:id]]` token only exists in chat prompts.

### Attention, globally

The cross-session banner above the composer is gone. Waiting sessions get an
ochre LED in the session list. One queue in front of you (rail), one behind you
(list).

---

## 11. Motion + accessibility

One orchestrated moment: opening the rail staggers its disclosures 40ms apart.
A pending approval pulses the ochre LED once and draws the card's left edge down
over 180ms. Everything else responds only to input. `prefers-reduced-motion` and
the existing `.reduce-motion` class are respected.

- Ledger state is shape + label, never color alone ("waiting", "40 rows").
- Approval focus order: intent → evidence → scope → Reject → Approve.
- Disclosures are real `<button aria-expanded>` rows inside labelled landmarks.
- Readouts that change during a run are `aria-live="polite"`.
- Muted text binds to `--muted-foreground`, never a hand-mixed alpha that breaks
  in light themes.

---

## 12. shadcn / Base UI blocks

Reuse `Button`, `Badge`, `Switch`, `Separator`, `ScrollArea`, `Collapsible`,
`Tooltip`, `DropdownMenu`, `Command`, `Progress`, `Field`/`FieldGroup`,
`InputGroup`, `Sheet`, `Dialog`, `Skeleton`.

Add: `toggle-group` (access mode), `empty` (rail sections, no results), `item`
(rail rows), `accordion` if we want strict single-open behavior.

Do not hand-roll: switches, separators, scroll containers, form layout in
ask-user, focus rings.

---

## 13. Implementation map

**Routing / identity**
- `src/App.tsx`: `/session/:sessionId?`; redirect `/session/:type/:id` →
  `/session/:id`.
- `src/pages/chat.tsx`: drop `type`; drop the `Ctrl+Tab` mode switch.
- `src/lib/store/session/types.ts`: remove `SessionType`; `SessionMeta` loses
  `type`.
- `.../session/meta.ts`: `createMeta()` without type; one `defaultGroups()`.
- `.../session/commands.ts`: `createSession(title?)`. Update `purgeSessions`,
  `branchFromSession`.
- `.../session/index-store.ts`: no type filters; migration v3 drops `type`.
- `components/layout/navigation.tsx`: one item (`Sessions`), no `activeType`.
- `components/chat/sidebar/header.tsx`: remove the Tabs block.
- `.../sidebar/session/item.tsx`: one icon.

**New**
- `components/chat/dock/{dock,dock-live,dock-readout,scope-readout}.tsx`
- `components/chat/ledger/{ledger,ledger-header,ledger-row,diff-well}.tsx`
- `components/chat/approval/{approval-card,approval-actions,approval-resolved}.tsx`
- `components/chat/timeline/scope-marker.tsx`
- `components/rail/{context-rail,rail-disclosure,rail-strip}.tsx`
- `components/rail/session/{needs-you,plan,model,persona,tools,folders,access,sources,budget}.tsx`
- `components/rail/page/{contents,used-in,related,tags,details}.tsx`

**Changed**
- `components/chat/messages/tools/types.ts` + `registry.ts`: add
  `consequence` and `danger`.
- `components/chat/messages/parts.tsx`: emit `<Ledger>` and `<ScopeMarker>`.
- `lib/store/use-ui-state-store.tsx`: `railOpen`, `railSection`,
  `railExpanded` per mode; migration.
- `pages/journal.tsx`: mount the page rail.

**Removed**
`composer/agent/{bar,attention,tool-activity,enabled-tools,access-control,prompt-card}.tsx`,
`composer/web-menu.tsx`, `composer/persona-select.tsx` (becomes a rail section),
`sidebar/footer.tsx` (budget moves to the rail), `sidebar/header.tsx` tabs.

**Settings**
`defaultAgentModel` merges into `defaultModel`; access default stays a single
setting; settings dialog loses the chat/agent split.

---

## 14. Open questions

1. Mutations stay expanded after completion — confirm it is signal, not noise.
2. Approval scope ("all writes in this folder this session") — now or v2?
3. Rail width fixed 300 or drag-resizable and persisted?
4. Nav label: "Sessions" instead of "Chat"?
5. Scope edits made mid-run apply to the next turn. Confirm that is the behavior
   you want, rather than live application.

# Hegemon: Copper Code interactive prototype (UX)

## Goal
Build a clickable prototype of Copper Code that the council passes: every member gives ≥9/10 on every rubric category in the same round.

Copper Code combines Copper (Collin's quiet WebKit browser) with T3 Code agent threads. Threads are tabs. A thread's own browser tabs hang under it. Spaces hold projects. Thread details, harness, model, machine, usage and subscription limits are all reachable without cluttering the column.

## Inputs (read these)
- Agreed static mockups, which are the design baseline: `~/plans/copper-code-mockup/mockup-v2.html` and `mockup-v3.html`, with PNGs in the same folder.
- Copper's real look: `~/src/copper/site/assets/post-sidebar.webp`, `~/src/copper/.github/screenshot.png`, `~/src/copper/docs/spaces.md`, `docs/sections.md`, `docs/groups.md`, `docs/tabs.md`.
- The T3 facts the UI must expose:
  - per thread: agent and harness version, model and effort, machine and folder, branch, context use, token use, tasks, the thread's browser tabs and whether the agent is driving one;
  - global: subscription 5-hour and weekly limits per provider, and per-machine load.

## What may change
Everything inside one self-contained file, `variants/<X>/index.html`. That covers HTML, CSS and vanilla JS. There are no network requests. The font is `../../inter.woff2`, and any images are inline SVG or CSS.

## Contract (the test harness relies on it; keep it)
- `[data-col]`: the sidebar column.
- Rows: `[data-row][data-kind="thread"|"page"][data-id]`. A thread's pages also carry `data-parent="<thread id>"`. The open row has `aria-current="page"`.
- One thread is titled exactly `Make the sidebar remember which folders were collapsed between launches` (the long-title edge case).
- Project folders: `[data-folder]` with `aria-expanded`. Clicking it toggles, and collapsing hides its rows.
- Pinned items: `[data-pin][data-kind]`. Include at least one pinned thread and one pinned site.
- Space chips: `[data-space]` with `aria-pressed`. There are at least 3. The 3rd Space starts with no projects, threads or pages, and shows an empty state with an action button.
- Usage: `[data-usage]` opens `[data-popover="usage"]`, whose text includes "5-hour" and "week".
- Thread details: `[data-thread-title]`, shown when a thread is open, opens `[data-popover="details"]`. Its text includes "Model", "Machine" and "Context".
- Composer: `[data-composer]` (textarea or input). Enter sends and appends a `[data-msg]`.
- Palette: Ctrl+K or ⌘K opens `[data-palette]`, which has an input. Typing filters the `[data-palette-item]` entries. Enter opens the highlighted one, and Esc closes the palette.
- New tab: Ctrl+T or ⌘T adds a page row, makes it current and focuses `[data-field]`.
  - A URL plus Enter turns the row's title into that host.
  - Words plus Ctrl+Enter or ⌘Enter start a thread row instead.
- Close: each row has a `[data-close]` button on hover or focus. Middle-click closes too.
- Esc closes any popover.
- Both `prefers-color-scheme` modes look intentional, and `prefers-reduced-motion` turns off non-essential motion.
- No console errors.

## Test
- `./run.sh variants/<X>` writes `evidence/<variant>/`, containing screenshots, `checks.json` and `INDEX.md`.
- The main flows are F1–F11, and the edge cases are E1–E6. See harness.mjs.
- Hidden flows are run once at the end and are not shown to workers.
- UX can't be fully measured, so the council's rubric score, given that evidence, is the test.

## Rubric (scored per category, 0–10; frozen after round 1's ≤3 adopted changes)
1. Copper fidelity: it looks and feels like Copper (a washed paper column, one field, quiet rows, a white pill for the live row, emoji Space chips, no toolbar chrome), not like T3.
2. Model clarity: in 3 seconds you can tell threads from pages, which pages belong to which thread, and what is working or waiting on you.
3. Information access: harness, model, machine, context, usage, limits and load are each reachable in ≤1 click, with nothing cluttering the rows.
4. Interaction quality: every flow works. That covers mouse and keyboard, reverse paths (close, collapse, Esc), focus management and believable feedback.
5. Visual craft: type, spacing, alignment and hierarchy, in both light and dark.
6. Accessibility and robustness: visible focus, roles and labels, contrast, reduced motion, long titles, narrow windows and empty states.

## Baseline
`~/plans/copper-code-mockup/mockup-v3.html` (static) fails most interaction checks by construction.

## Budget
At most 3 build rounds and 5 council rounds. Three Opus workers per build round.

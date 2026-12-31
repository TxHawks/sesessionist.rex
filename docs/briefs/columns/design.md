# The columns interface: design and rules for all tickets

The launcher gets a new interface, chosen over five rounds with a prototype: variant B ("Columns") in
`src/ui/home-prototype/` on the branch `prototype/columns`. It was in this tree until ticket 7 removed it. This file has the
decisions; the tickets beside it (`1-…` to `7-…`) split the work.

**The prototype is the reference for looks, words, keys and matching.** When this file and the prototype differ, this file
wins. When neither answers a question, keep what the launcher does today (`README.md`, the inventories `docs/research/`).
Don't invent product behaviour.

Look at it in a checkout of that branch:
`node src/ui/home-prototype/main.ts --screen home|browse|search|preset|name|worktree|branch|clone|destination|cloned|history|confirm|wait|error`.
Only `b-columns.ts` (drawing), `model.ts` (flow and matching, where `app.mode === "columns"`), `kit.ts` (colour, pen, pictures)
and `data.ts` (folders, index) matter. A, C and D were rejected. To look at your own screens, too, write the cells of a `tui`
test app (`createTestApp`: `cell(x, y)`) into an SVG.

The prototype is throwaway code. Take its decisions, not its structure: it has no error handling, invents sessions and
branches, pretends to create folders, and keeps everything in one object. Nothing under `src/` may import from it.

## What it looks like

- **The pane** is wide: the plugin's default `bounds` become `{ 0.1, 0.1, 0.8, 0.8 }`.
- **Rail** on the left, 28 columns, only when the pane is at least 112 columns wide. On home: the groups with their counts
  (Everything, Running, Projects, Layouts, Recent) and "Start from" (A folder ⌥ Z, GitHub ⌥ G, History ⌥ M). In a draft: what's
  decided so far as steps (✓ done, ● now, ○ to come), with values. On the folder screen: Places and Often, too.
  Without a rail, one line at the top says the same: the shortcuts on home, `code › Folder` in a draft.
- **Bar**: `⚡`, the text field, a note flush right (`24 items`, `✓ free`, a problem), and a rule under it.
- **Body**: the list, and beside it the **details**: labelled facts (Session, Folder, Layout, Git), always the same lines on a
  screen, then a picture of the layout at its real proportions, and small ones of its other tabs.
- **Footer**: `↵` and what Enter does, as a sentence (`Start api in ~/code/api with code`), and the keys that matter,
  flush right. The least important hints go first when it's tight.
- A space between `⌥` or `⌃` and the letter: `⌥ Z`.
- Users see the word **Layout**. The code, the definitions and the history keep saying preset.

## Colour

Greys, and one orange for the launcher itself: bolt, marks, highlight. Green is for what runs. A colour per kind of thing
appears in three places only: the **details** (a place amber, a layout teal, a branch blue), the **path typed on the folder
screen** (amber), and **branches and worktrees** wherever they are, except in home's and history's rows, which are grey. The
picture of a layout is grey, or faintly green if the session runs. Values: `lookOf()` in `b-columns.ts`, `tonesOf()` in `kit.ts`.
Neutrals are mixed from the terminal's own background, so a light theme works. Without a known background, assume dark.
No meaning by colour alone.

## Sizes

- From 112 columns: rail, list, details. From 76: list and details. Below 76 columns, or when there are too few rows for the
  facts and a picture, the picture goes first; then the facts go under the list. The list keeps at least 3 rows.
- The launcher also runs in ordinary terminals of any size (the Startup command, users' own `bounds`). It must stay usable at
  80×24, and correct (nothing thrown, the highlight visible) down to 20×10.
- Nothing that today's details pane says may become unreachable. Text longer than its room wraps or scrolls (Shift-↑ ↓, wheel).

## What stays as it is

- Everything about launching, switching, history, Git, clones, jobs, locks and focus. This is an interface change.
- The controller's model (`src/app/api.ts`): functions show screens, and returning is Back. Back returns to a screen as it was
  left. Keys typed ahead, `setBusy` with its held Enter, waits after 500 ms, Esc and Ctrl-C keep their meaning.
- Mouse: click highlights, double-click selects, the wheel scrolls. What looks like an entry or a step can be clicked.
- Reasons, warnings and notices keep their texts, unless a ticket changes them. (Ticket 7: they say "layout", too, and the
  launcher's own labels say "folder". Only errors about the definitions say "preset".) They must stay visible: state
  warnings, the Startup host's lines, "Loading…", ✕ for what's unavailable.
- Text from outside (names, paths, Git, Rex) stays sanitised for display, as `displayPath`, `sanitize` and `plainText` do now.
- No fake progress: a wait shows its hint and a spinner. It doesn't know how far it is.

## Rules for every ticket

- **Agreed test seams**:
  1. a screen through `createTestApp`: keys and mouse in, `screen()`, cells and the screen's result out;
  2. a feature's flow through a stand-in `AppApi`, as the tests in `test/unit/*-ui.test.ts` do;
  3. the exported functions of modules that don't draw, on real temporary directories;
  4. the bundle in a pseudo-terminal, with the stand-in `rex` (`test/e2e`);
  5. the Lua action through `test/lua/rex_stub.lua`.
  Test what a user sees or gets, at a few telling sizes; not colours cell by cell, and not the prototype's internals.
- **Existing tests** hold the behaviour inventories (A…, B…). Change one only where this design changes what it checks, and keep
  what else it covers. Never delete coverage to get green.
- **Each ticket leaves everything working**: `pnpm run check` passes, `dist/` is rebuilt in the same commit as `src/`, and
  `README.md` is true for what you changed.

## What's there to build on (tickets 1 and 2 are done)

- **`src/ui/frame.ts`**: the frame. Its header has a guide. A list draws in it with `createList`'s option `frame`
  (`src/ui/list.ts`); any other screen uses `createFrame()`. `src/ui/home.ts` is the example to follow. Text is `Ink` with tones;
  colours are only in `src/ui/draw.ts`.
- **`src/folders/finder.ts`**: finding folders, creating none. Its header has a guide with a screen's whole life.

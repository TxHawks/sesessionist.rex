# 7: Finish: remove the old look and the prototype

**Blocked by:** 1–6.

## What to build

The new interface as one consistent whole, with nothing left of the old one or the prototype.

## Acceptance criteria

- [ ] Go through every screen and flow on fixtures, at 170×56, 120×40, 96×44, 80×24 and 20×10, on dark and light backgrounds; look
      at pictures of them, compare with the prototype, and fix what's inconsistent between screens: words, spacing, colours, keys.
- [ ] The Startup command's launcher (`docs/research/inventory-launch-startup.md`) works at the size of an ordinary terminal.
- [ ] Code, options and styles that no screen uses any more are gone, and so are `src/ui/home-prototype/` and the `prototype` script.
- [ ] README describes the launcher as it is now, from top to bottom, including Known limits. AGENTS.md's Layout is right.
      `THIRD_PARTY_NOTICES.md` still covers what the bundle contains.
- [ ] `docs/plan.md` has a short note, with a pointer to `docs/briefs/columns/design.md`, on what this changes of the plan.
- [ ] The first frame isn't noticeably slower than on `main`. Measure both on fixtures and report the numbers.
- [ ] `pnpm run check` passes twice in a row.
- [ ] The cleanup race in `test/unit/git-run.test.ts` ("a process that Git leaves behind writing forever…": `kill ESRCH`) is fixed: the
      process may end between the check and the kill.

## Notes from the tickets before

- Sheets (`src/ui/sheet.ts`) still write keys the old way, `Back [b]`, and a confirmation has the line `Select [enter] · Back [esc] · …`.
  The frame writes `esc back`. Make the sheets' keys look like the frame's.
- AGENTS.md's Layout lacks `src/folders/`, `src/ui/frame.ts`, `src/ui/draw.ts`, `src/ui/sheet.ts` and `src/app/steps.ts`, and says that
  all screens are built on `ui/list.ts`.
- Tests: `test/support/sheet.ts` has `sheetOf(app)` for what a sheet says; in `test/e2e`, `app.screen()` is only the sheet while one is open.
- `Pen.fade` has a stand-in for colours of screens in the old look (`rgbOf`). It may not be needed any more.
- The old look is gone from `src/ui/list.ts` since ticket 6, and `ListOptions.frame` is required. Nothing on screen uses `Row.title` and
  `Row.details` (`src/catalog/rows.ts`) any more.
- `src/ui/draft.ts`, `src/ui/outcome.ts`, `src/ui/folders.ts`, `src/ui/folder-preview.ts`, `src/ui/clone-form.ts` are new, too: AGENTS.md's Layout.
- Before it's removed here, the prototype is on the branch `prototype/columns`. `design.md` and the tickets speak of it as if it were
  in this tree: make `design.md` say where it is now. The tickets can stay.
- The seven tickets each wrote their part of README.md. Read it as someone who installs the launcher: one word for each thing
  (the user sees "layout", "history", "folder"; the definitions say `presets`), no line about how it used to be, except in
  "Differences from the older launcher", and lines of an even length.
- Some comments grew lines that are much longer than the others around them. Wrap those.
- `pnpm run check` with its output in a file shows a `RangeError: Invalid array length` from esbuild-wasm's launcher during the build.
  It does no harm, and it's not ours.
- Not part of this: what Enter does on an error (it dismisses, as before), and keys typed while Git is asked, which are dropped as
  before.

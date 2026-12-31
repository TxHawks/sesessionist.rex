# 2: Finding folders (no interface)

**Blocked by:** nothing.

## What to build

The part of the folder screen that doesn't draw: listing folders, a glance at what each is, the places to start from, an index
of folders to search, and what a typed text means. Ticket 5 draws it; ticket 3 uses the Git glance. Put it in `src/folders/`,
with as small an interface as you can.

The rules are in the prototype's `data.ts` and `model.ts`: `searchItems`, `searchPaths`, `expansions`, `placeFor`, `closeness`,
`follow`, `target`, `notNew`, `folders`, `inside`, `peek`, `repository`, `readme`, `places()`, `startIndexing`. How
these behave was tried and approved. Reuse `matchPositions` (`src/catalog/rank.ts`), and `src/launch/paths.ts` for zoxide,
`~`, resolving and creating.

## Acceptance criteria

- [ ] **Short paths, level by level.** From a folder with `ai-foo/gogo/ohoh`, `ai-/gg/oo` finds it. Each part is a name, its
      start, a bit of it, or letters in order starting with its first; closer matches come first, then folders used often.
      `~/…`, `/…` and `..` work. A trailing slash gives the folder itself, then what's in it.
- [ ] **Bits of any path.** `v/fe` finds `~/code/vex/fe` in the index from anywhere, also with levels left out.
- [ ] **A name** gives the current folder's matches, then those elsewhere; elsewhere first only if clearly better.
- [ ] **Whole names go in at once**: `vex/` enters `vex`, `v/` doesn't enter anything.
- [ ] **A new folder**: which folder it would be made in and its name, where the folders before the last part may be short
      (`ai-/gg/oo/new`). Or why there's none: it's there already, the name is missing, or no folder fits clearly enough. Of
      parents that fit equally, the one with the best match for the whole text. Never a parent found only by a bit from the
      middle of a word, neither here nor elsewhere (stricter than the prototype). If no folder fits, the reason carries what was
      typed before the last slash and the new name, for ticket 5's text. Whether the new folder is likelier meant than any that was found.
- [ ] **What Tab writes out** for a text and a highlighted result, as `target` in the prototype.
- [ ] **Offsets of what matched**, for underlining, also with accents and wide characters.
- [ ] **Index**: zoxide's directories, most used first, then a walk below the presets' base directories and those, with the
      prototype's depths, skipped names and cap of 12,000. It runs in slices, so that keys never wait for it, reports progress,
      stops when aborted, survives link loops and unreadable directories. If zoxide is missing or fails, the rest still works and
      the reason is available (today's texts).
- [ ] **Glance** at a folder: language or tool, Git state from files alone (branch; `N worktrees` for a container), its folders and
      files, first lines of its README. No process is started for it. Reads are bounded: huge directories, huge or strange
      files, FIFOs and devices do no harm.
- [ ] **macOS privacy**: Desktop, Documents, Downloads and the other guarded folders are never read before the user opens them,
      by the walk, a glance or a search. They're still listed.
- [ ] With 12,000 indexed folders, a key costs under 50 ms. Measure it and report the numbers.
- [ ] Nothing here changes the file system.

## Files

`src/folders/*`, `test/unit/folders-*.test.ts`. Nothing imports it yet, so `dist/` and README don't change.

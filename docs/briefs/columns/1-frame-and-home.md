# 1: The frame, and home in it

**Blocked by:** nothing.

## What to build

Opening the launcher shows home in the new design: rail or top line, bar, grouped list, details with the layout's picture,
footer sentence. Everything home does today still works. The other screens still look as they do now, and work.

The frame is what tickets 3, 4, 5 and 6 build on, so its interface matters more than anything else here. Make it a deep
module: a screen says *what* is in the rail, the bar, the body, the details and the footer; the frame decides *where* it goes at
this size, what gives way, and where clicks land. Suggested files: `src/ui/draw.ts` (colours, pen, pictures of layouts, from
`kit.ts`) and `src/ui/frame.ts`. `createList` (`src/ui/list.ts`) should be able to draw in the frame while its keys, highlight,
busy state, type-ahead and results stay as they are, so that ticket 3 can move the other lists by changing options.

## Acceptance criteria

- [ ] Home looks like the prototype's `--screen home` at 170×56, 120×40 and 96×44, on a dark and a light background.
- [ ] Rail entries and counts are right, and a click on one works. Tab and Shift-Tab go through the groups; the filter and the
      highlight behave as in the prototype. Without a rail, the chosen group shows in the bar.
- [ ] Details: Session (with `● running`, and the session's ID, dim), Folder, Layout (label, tabs, panes), Git (today's Worktree
      value, asked for only for the highlighted row, with its `…` and `—`). Then the picture. A row that can't launch says why in
      place of the picture, in full.
- [ ] Rows keep today's glyph, name, action and ✕, and matches in name and path still show why a row matched, though the path is
      now in the details: mark it there. Branches beside the rows come with ticket 3.
- [ ] State warnings, the Startup host's lines, "Loading…", the empty states and Ctrl-R (in the footer's hints) are there.
- [ ] The sizes in `design.md` hold, from 170×56 down to 20×10, also while resizing.
- [ ] The default `bounds` are the new ones (Lua, its tests, README).
- [ ] Drawing a frame takes a few milliseconds with 200 rows.

## Files

`src/ui/draw.ts`, `src/ui/frame.ts`, `src/ui/list.ts`, `src/ui/home.ts`, what `src/app/controller.ts` needs for home,
`lua/sesessionist_tui/init.lua`, their tests, and README: Options, Lists and text fields, Home. Edit MRU shares
`createCatalogList` with home: keep it working, but ticket 3 gives it its look.

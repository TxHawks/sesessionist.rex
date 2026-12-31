# 3: Edit MRU, layout, name, worktree and branch screens in the frame

**Blocked by:** 1, 2.

## What to build

Every remaining list and text field gets the new look: Edit MRU ("History"), the preset list ("Layout"), the name field, the
worktree chooser, the branch list, the exact branch name, the branch review, the worktree directory field. Flows, rows, reasons
and texts stay, unless listed here.

## Acceptance criteria

- [ ] Each looks like its prototype screen (`history`, `preset`, `name`, `worktree`, `branch`), with rail steps, details,
      picture and footer sentence. Screens that the prototype doesn't have follow the same pattern.
- [ ] Details show what the choice leads to: the session's final name, the folder, the layout, the branch or commit. Everything
      today's details panes say is still there, such as "Hidden from home" in Edit MRU and why a checkout is unavailable.
- [ ] Rows on home and Edit MRU show their folder's branch or `N worktrees`, grey, from the Git glance of ticket 2, read only for
      rows in view.
- [ ] Name: `✓ free`, or why not, while typing (`validateName`, and names of running sessions ignoring case). Enter's own checks stay.
- [ ] Branch list: text matches branches' names only. Text that isn't exactly a listed branch adds a **first** row `+ TEXT`, "new
      branch", which goes on as **Enter branch name…** does today with that name: looked up, asked of `origin`, reviewed. As on the
      folder screen, the highlight starts on the first branch that has the text as it is (ignoring case), and on the new row only if
      none has. **Enter branch name…** stays while nothing is typed.
- [ ] Edit MRU: Ctrl-D and Ctrl-X as today, in the footer as `⌃ D remove` and `⌃ X clear all`.
- [ ] No screen besides messages, waits, confirmations (ticket 4), Directory, Zoxide (ticket 5) and the clone fields (ticket 6) has
      the old look.

## Notes from the tickets before

- The Git glance is `git(path)` of `createFinder(context)`. It remembers what it read, so make a new finder on Ctrl-R. A list in the
  frame asks for the ink of drawn rows only, so ask there.
- **Fix with it:** `git()` looks for `.git` in folders that macOS guards (Desktop, Documents…) before the user opened them. `glance()`
  asks `disk.closed` first, `git()` doesn't. Home lists such folders, so `git()` mustn't touch anything in them either. Test it.
- The picture's prompt can show the branch, as in the prototype.
- Rows on home have an empty `note` where the branch goes. A layout's row keeps "Create a new session" there.
- `createCatalogList`, `rowLine` and `rowDetails` in `src/ui/home.ts` serve only Edit MRU now. Remove them when it's in the frame.
- Details show paths as home does (`shortPath`: `~`, and base directories as defined).

## Files

`src/ui/history.ts`, `src/ui/worktree.ts`, `src/ui/branches.ts`, in `src/ui/adhoc.ts` only the preset list, the text field and
`filterDrawn`, `src/app/hooks/{branches,worktree}.ts`, small additions to `src/ui/home.ts`, tests, and README: Edit MRU, Name,
Worktree chooser, Branches.

# 5: The folder screen

**Blocked by:** 1, 2.

## What to build

One screen to choose a folder. It replaces the Zoxide list and the Directory browser, in both ad hoc routes: layout first
(Enter on a layout on home), and folder first (⌥ Z). See the prototype's `browse` and `search`, and `drawMiller`, `drawResults`,
`drawCreate`, `drawPeek` in `b-columns.ts`. What a typed text means comes from ticket 2; draw that, don't decide it again.

- **Columns**: the folder's siblings, what's in it, and a preview of the highlighted one. While something is typed, the left column
  makes way and results are whole paths, grouped "In ~/code" and "Elsewhere", with what matched underlined.
- **Create line**: directly under the bar while something is typed, off the scrolling list: `+ Create ~/code/new  ⌥ N`, or why
  there's nothing to create. If no folder fits clearly enough: ``No `ex` folder to create `new` in``, backticks included, with what was
  typed before the last slash and the new name (not the prototype's "No folder like that…"). If the
  text ends in a slash there's no new name, so only ``No `zz` folder``. The highlight starts on the best match, and on this line only if a new folder is likelier meant.
  As more folders are found, an untouched highlight follows the best match.
- **Places and Often** in the rail.

| Key | Does |
|---|---|
| Enter | Go on with the highlighted folder; on the Create line, create it and go on with it |
| → / ← | Into the highlighted folder / out to the parent. ← with text typed clears it. Backspace without text goes out |
| Tab | Write out the typed path: `ai-/gg/oo` → `ai-foo/gogo/ohoh/`. Without text, nothing |
| ⌥ N | Create the folder of the Create line |
| ⌥ P, ⌥ ⇧ P | Next, previous place |
| ⌥ . | Show or hide hidden folders |
| ⌥ G | Clone repo, only where the browser offers it today |

## Acceptance criteria

- [ ] All of the above, at 170×56, 120×40, 96×44 and 80×24.
- [ ] Layout first opens at the layout's `base_dir`, else home. Folder first opens at the `base_dir` of the layout with the ID `code`,
      else home. Then Layout → Name, or Name, as today. Back returns to the folder screen as it was left, and home's draft slot (B15)
      still resumes a draft.
- [ ] A folder is created on Enter or ⌥ N, through `createDirectory` with its reviewed parent, and its identity is remembered for the
      launch (B20), as today. Only the last part can be new. Refusals are explained and leave the screen as it was.
- [ ] Enter resolves and checks the folder as `resolveSource` does today. With no match and nothing to create, Enter does nothing. In an
      empty folder without text, Enter goes on with that folder.
- [ ] Without zoxide, or with an error from it, the screen says so and works.
- [ ] The screen opens at once: neither zoxide nor the index is waited for. Both stop when the screen is left for good.
- [ ] A click on a done step in the rail goes back to that step, as it was left. Ticket 6 needs the same: make it reusable.
- [ ] The screen can also choose where to clone, for ticket 6: the Create line then says `Clone into ~/code/tui`, is there before
      anything is typed with a suggested name, and nothing is created by the screen itself.
- [ ] `createZoxide`, `createDirectoryBrowser` and what only they used are gone, and their behaviour is covered by new tests.

## Notes from the tickets before

- `src/folders/finder.ts` says when to call what: `follow`, `search`, `look`, `expand`. `creation.state` is what the Create line says;
  `matched` goes to `markMatches`. What's typed isn't sanitised in `nowhere` and in a new folder's name: do that when drawing.
- A missing or unreadable folder just lists as empty. `resolveSource` says why: show that.
- `src/ui/draw.ts` can't clip a drawing to a part of the pane yet, as the prototype's `within` (`kit.ts`) does.
- The frame's `hit` takes double clicks: `of` names the thing that both clicks must hit.
- Zoxide can know folders outside the base directories, too. Tests use temporary homes and a stand-in `zoxide`.

## Files

A new `src/ui/folders.ts`, `src/app/hooks/adhoc.ts`, in `src/ui/adhoc.ts` only the browser and the zoxide list, tests, and README:
Directory browser, Zoxide and Preset.

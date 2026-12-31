# 6: Clone: one form, then the folder

**Blocked by:** 3, 4, 5.

## What to build

⌥ G opens one form with the repository, the layout and the session's name. Enter goes on to the folder screen to choose where;
Enter there clones. Then the branch is chosen, as today. See the prototype's `clone`, `destination` and `cloned`, and `drawForm`.

| Key | Does |
|---|---|
| Tab, ⇧ Tab, ↑ ↓ | Next, previous field |
| ← → on Layout, or a layout's first letters | Choose the layout |
| Enter | Go on. If a field isn't right yet, go to that field, and say why |

## Acceptance criteria

- [ ] Every address that `parseAddress` takes works. A pasted address loses its `https://github.com/` or `git@github.com:` in the
      field, which shows `github.com/` itself. What's wrong shows over the field.
- [ ] The layout starts at the one already chosen when coming from the folder screen, else at `code`, else at the first.
- [ ] The name follows the repository until it's edited, and again once it's emptied. It's checked as on the name screen.
- [ ] The details beside the form show what will be made.
- [ ] The folder screen opens at the parent of `parseAddress`'s suggested destination, even if that doesn't exist yet, with
      `Clone into …/REPO` highlighted. Another name can be typed, or another folder chosen: then the clone goes into `FOLDER/REPO`. If a
      folder with the clone's name is there, it's offered first as "already there", and Enter inspects it as today.
- [ ] Nothing is contacted or created before Enter on the folder screen. From there on, `openDestination`, `chooseCheckout` and their
      refusals, confirmations, cancellation and clean-up behave as today (B23–B33).
- [ ] Back returns to each screen as it was left. Clicking a step in the rail goes back to it, and to that field in the form.
- [ ] Without any layouts defined, the form says so, as today.

## Notes from the tickets before

- **The folder screen clones already:** `createFolders` (`src/ui/folders.ts`) with `clone: { repository, name, session }` ends with the
  destination as `path`, and creates nothing. `src/app/hooks/adhoc.ts` is the example of its life: `state` kept in the draft, `leave()`
  in a `finally`. Any folder with the clone's suggested name counts as "already there", also elsewhere: `~/old/tui`, not `~/old/tui/tui`.
- **What's decided so far:** `viewDraft` (`src/ui/draft.ts`) gives the rail's steps, the details with a **Clone** fact, and the sentence's
  parts. `src/app/steps.ts` has going back to a step. `hooks/clone.ts` already goes back to clicked steps, for its old order of
  screens; the new order is Repository, Layout, Name, then Folder, then Worktree.
- `checkName(text, labels)` (`src/ui/adhoc.ts`) checks a name as the name screen does. `createPresetList` shows how layouts are named.
- `createTextField` serves only the old clone fields. Remove it, and the old look in `src/ui/list.ts` if nothing else uses it.
- To look at screens in the real flow, run the whole controller on a fixture with stand-ins for `rex` and `zoxide`. Nothing may
  contact GitHub: see the clone tests' `insteadOf`.

## Files

A new `src/ui/clone-form.ts`, `src/app/hooks/clone.ts`, `src/ui/clone.ts` if needed, tests, and README: Clone repo.

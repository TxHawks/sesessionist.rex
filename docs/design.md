# How the interface is designed

The rules that every screen keeps. What each screen shows is in `docs/guide/screens-and-keys.md`, and where things go at
each size in `src/ui/frame.ts`.

## Colour

Everything is grey, except:

- **The launcher itself, and what's wrong**: `hot`. The highlighted row has a ground of its own.
- **What runs, is free or is done**: `live`.
- **What the filter matched**: `match`, and underlined.
- **A folder, a layout, a branch**: `place`, `layout` and `branch`, each in few places, so that they stand out there:
  - all three in the details
  - a folder also in the path that's typed on the folder screen
  - a branch or worktree also wherever else it's shown, except in the rows of home and the history, which are grey
- **A language's icon** on the folder screen, quietly.

Colour never carries a meaning alone: a mark or a word says the same, such as ✕, ● or "running". Greys are mixed from the
terminal's own background, so check a light theme, too.

## Space

- The launcher also runs in ordinary terminals, as the Startup command. Keep it usable at 80×24, and correct down to
  20×10: nothing throws, and the highlight is visible.
- When it's tight, the picture goes first, and the least important hints go before the others.
- Whatever is cut can still be read: in full in the details, where it wraps and scrolls.

## What a screen says

- The details have the same facts in the same order for every row of a screen, with `—` for what's unknown.
- The footer says what Enter will do, as a sentence: `Start api in ~/code/api with code`.
- What can't be chosen has a ✕, and the details say why, in full.
- A wait has a hint and a spinner, never a bar or a percentage, as the launcher doesn't know how far it is.
- Text from outside (names, paths, Git, Rex) is made safe before it's drawn: `sanitize`, `displayPath` or `plainText`.

## What a screen does

- Back returns to the screen before, as it was left.
- Whatever looks like an entry, a step or a button can be clicked.

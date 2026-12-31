# 4: Waits, messages and confirmations over the screen

**Blocked by:** 1.

## What to build

A wait, an error, an explanation, a retained warning and a confirmation appear as a sheet over the screen they're about, which
stays visible, dimmed. See the prototype's `wait`, `error` and `confirm`.

## Acceptance criteria

- [ ] The screen before stays drawn, dimmed, without a cursor, and takes no keys or clicks. If there was none, the sheet is on an
      empty frame.
- [ ] Every text, key, delay, exit code and focus rule stays as it is: Back [b], Retry [r], Dismiss [esc], `unwinds`, the 500 ms, no
      dismissal by keys typed ahead. The actions are also buttons that can be clicked.
- [ ] Waits show a spinner and their hint; no steps and no bar.
- [ ] Long messages scroll and say so. Paths in them aren't cut without a way to read them.
- [ ] Confirmations are the prototype's two buttons: ← → ↑ ↓ and Tab move, Enter chooses, the safe one is first.
- [ ] A sheet fits at 20×10.
- [ ] A spinner redraws the sheet only as often as it must, and nothing animates once the launcher is done.

## Notes from the tickets before

- Neither `src/ui/draw.ts` nor `src/ui/frame.ts` can dim what's drawn yet. The prototype's `fade` (`kit.ts`) shows how it looked.
- The screen under a sheet can still be in the old look, until tickets 3, 5 and 6 are done. Dim whatever is there.
- The screen under a sheet still gets its answers late (a Git look-up, more folders). That may redraw it, never act.

## Files

`src/ui/message.ts`, `src/ui/wait.ts`, `src/ui/confirm.ts`, what `src/app/controller.ts` needs, tests, and README: Waiting,
messages and errors.

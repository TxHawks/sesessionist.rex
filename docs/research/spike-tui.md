# Spike: does vercel-labs/tui (npm `tui@0.5.3`) fit the picker?

Date: 2026-12-30. The spike code is in `spike/`, which is gitignored. It ran on Node 26, Bun 1.4, esbuild 0.28.2 and macOS.
**Answer: yes.** Every question below was answered by a real run. All 16 `node --test` cases pass, and all 8 PTY runs (4 scenarios × Node/Bun) pass. Everything below is fixture evidence: I used a stand-in `rex`, a Python PTY and an xterm.js emulator. Nothing here proves how Rex itself behaves.

## Setup
- In `spike/`: `npm install --save-exact --omit=optional tui@0.5.3` gives `"tui": "0.5.3"` and adds 2 packages (`tui` at 3.1 MB and `scriptc` at 44 KB). There are no install scripts.
  - **Packaging note:** a plain install, without `--omit=optional`, also pulls the platform's native CLI, `@scriptc/cli-<platform>@0.6.0`, which is **227 MB unpacked** (from `npm view`). The library never uses it at runtime; only `tui build` does. If we ship a bundle, the end user never installs it.
- esbuild sits in `spike/tools/` (its own package.json, with optional deps so that the platform's `@esbuild/<platform>` lands locally). npm 11 blocked esbuild's postinstall ("not yet covered by allowScripts"), and the binary works anyway. `@xterm/headless@6.0.0` is also in `tools/`, used to replay PTY output.

## 1. Imports under Node 26
`import { runApp, createTestApp, Input, Listbox, split } from "tui"` works from both `import-check.ts` (type stripping; `process.features.typescript === "strip"`) and `import-check.mjs`. **No warnings**: 0 bytes on stderr under `node` for both files, and under `bun import-check.ts`. The `import` export condition resolves to `node_modules/tui/dist/*.js`, so Node never strips types inside node_modules.

## 2. The picker (`spike/picker.ts`) and its tests (`spike/picker.test.ts`)
`createPicker({onPick, onQuit, rexBin?})` returns `{state, view, keys, reload}`. `main()` runs only `if (import.meta.main)`, so tests import the module without starting the app, and the bundle still runs it. The layout is `split(frame.rect, "rows", [1, 1, -1, 1, 3, 1])`: header, filter, list, rule, details (3 rows), footer.

### a. Up/Down and Ctrl-N/Ctrl-P move the highlight while the Input keeps focus
The Input is drawn first, so it takes the focus (`app.focused() === "filter/field"`). Keys reach handlers in this order:
1. the focused part (`Input.edit`);
2. the Input's `onKey`;
3. the app's `keys(key, frame)` callback;
4. tui's own Ctrl-C/Ctrl-Z handling.

The Input takes printable characters and the shell editing keys:
- Left/Right, Home/End;
- Ctrl-A/E/U/K/W;
- Alt-B/F/D;
- Backspace/Delete;
- **Ctrl-D** (forward delete, see c);
- Enter, but only when it has an `onSubmit`.

Up, Down, Ctrl-N, Ctrl-P, Esc, Ctrl-R, Ctrl-X, Alt-M/Z and Ctrl-C all fall through to `onKey`. So:
```ts
Input.Root(frame, {
  id: "filter", label: "Filter", value: state.query, placeholder: "filter…",
  onValueChange: (value) => (state.query = value),
  onKey: (key) => {                       // keys the Input didn't take; true = handled
    if (key.name === "down" || matchesShortcut(key, "ctrl+n")) return move(1), true
    if (key.name === "up"   || matchesShortcut(key, "ctrl+p")) return move(-1), true
    return false                          // falls through to runApp({ keys })
  },
}, (root) => Input.Field(root, { ...filterRect, x: 2, columns: filterRect.columns - 2 }))
```
The alternative, the pattern from `examples/finder.ts`, also works (test a2). Capture `navigate = root.api.navigate` inside the `Listbox.Root` body and call `navigate(key)` from `onKey`. The Listbox's own navigation already maps Ctrl-N/Ctrl-P to Down/Up.

### b. Highlight controlled from app state (our ranking, not tui's)
`rank()` is our own subsequence scorer and keeps groups in order. `state.highlighted` holds the highlight. `Listbox.Root` gets `highlighted: state.highlighted` and `onHighlight: v => (state.highlighted = v)`, with `items` set to **only the selectable rows, in our order**. When the filter removes the highlighted value, the view resets it to the first ranked entry. Changing it from outside (`state.highlighted = "p:notes"; app.frame.redraw()`) moves both the marker and the details (test b). `frame.redraw()` is the redraw call that works in both `runApp` and `createTestApp`; the picker keeps the last `frame` for its async callbacks.

### c. Keys: what arrives
These come from `createTestApp(...).input(rawBytes)`, which runs the real key reader (`spike/keys-probe.ts` → `keys-probe-output.txt`). Legacy bytes and kitty CSI-u bytes produce **identical** Key objects. Every one has `event:"press"`, `shift:false` and `alone:true`; the table lists only the fields that differ.

| key | bytes (legacy / kitty) | Key |
|---|---|---|
| Esc | `\x1b` (needs `advance(25)`) / `\x1b[27u` (immediate) | `{name:"escape", text:"", ctrl:false, alt:false}` |
| Ctrl-C | `\x03` / `\x1b[99;5u` | `{name:"char", text:"c", ctrl:true}` |
| Ctrl-R | `\x12` / `\x1b[114;5u` | `{name:"char", text:"r", ctrl:true}` |
| Ctrl-D | `\x04` / `\x1b[100;5u` | `{name:"char", text:"d", ctrl:true}` |
| Ctrl-X | `\x18` / `\x1b[120;5u` | `{name:"char", text:"x", ctrl:true}` |
| Ctrl-N / Ctrl-P | `\x0e` / `\x10` | `{name:"char", text:"n"/"p", ctrl:true}` |
| Alt-M | `\x1bm` / `\x1b[109;3u` | `{name:"char", text:"m", alt:true}` |
| Alt-Z | `\x1bz` / `\x1b[122;3u` | `{name:"char", text:"z", alt:true}` |
| Enter | `\r` / `\x1b[13u` | `{name:"enter", text:""}` |
| Up / Down | `\x1b[A` / `\x1b[B` | `{name:"up"}` / `{name:"down"}` |
| macOS Option-M without meta | `µ` | `{name:"char", text:"µ", alt:false}`, so it is typed into the filter |

Use `matchesShortcut(key, "ctrl+r")` and `"alt+m"`; it checks all three modifiers exactly. What I verified in tests:
- **Esc:** `app.input("\x1b")` delivers nothing; after `app.advance(24)` there is still nothing; after `advance(1)` the Esc arrives. `keyDelays: { escapeDelay: 0 }` delivers it at once, and so does kitty `\x1b[27u`. An Esc followed within 25 ms by `m` is read as **Alt-M** (the usual ambiguity).
- **Ctrl-C:** caught in the app's `keys`, and no exit follows. `createTestApp` never exits. Under `runApp`, a Ctrl-C that a handler took never reaches tui's `interrupt(130)`. The PTY run shows the code after `await app.done()` running and exiting 130 through our own `process.exit`.
- **Ctrl-D:** when the cursor is mid-text, **the Input eats it** as a forward delete. At the end of the text, or when the filter is empty, it reaches the app. If Ctrl-D must always be a command, the Input will need a wrapper, or the app should accept this.
- **Enter:** the home filter has no `onSubmit`, so Enter falls through to the app, which picks the highlighted row. The name screen's Input uses `onSubmit`.

### d. Blank separators between groups
This works by **drawing rows yourself**. Give the Listbox only the selectable items, and walk our display rows (entries plus `{kind:"sep"}`), skipping a line for each separator. Each entry is registered as a `Listbox.Item` with a body; the body replaces the default draw:
```ts
Listbox.Root(frame, { id: "results", items: ranked.map(e => ({ value: e.value, label: e.label })),
  highlighted: state.highlighted, onHighlight: v => (state.highlighted = v) }, (root) => {
  for (let r = 0; r < rect.rows; r++) {
    const row = rows[state.offset + r]; if (!row) break
    if (row.kind === "sep") continue                       // blank line
    const at = row.entry.value === state.highlighted
    Listbox.Item(root, { x: rect.x, y: rect.y + r, columns: rect.columns, rows: 1 }, () => {
      const style = at ? frame.theme.highlight : {}
      text(frame, rect.x, rect.y + r, " ".repeat(rect.columns), style)
      text(frame, rect.x, rect.y + r, `${at ? "▌" : " "} ${truncate(row.entry.label, room)}`, style)
    }, { value: row.entry.value, label: row.entry.label })
  }
})
```
Scrolling is ours too: `state.offset = scrollIntoView(state.offset, displayIndexOfHighlight, rect.rows, rows.length)`, where `scrollIntoView` is exported by tui. Down from "api" jumps over the blank row to "homepage" (test d).

Findings that rule out the built-in route:
- **Listbox's own navigation does not skip separators.** With separator items in `items`, Down lands on `"sep:1"`. `navigationMoveIndex` is called with no `isDisabled`, so `disabled` items are not skipped either (test d2).
- **`Listbox.Content`'s default rows show no highlight while the Input has the focus.** The Item style applies `theme.highlight` only when `focusWithin`. Test d3 shows the highlighted and plain cells are identical until `app.focus("l")`. That is another reason to draw rows ourselves.

### e. Screens in immediate mode
`state.screen` is `"home"` or `"name"`, and `view` draws one or the other. When the filter is not drawn, the first focusable part drawn takes the focus with no `focus()` call: `app.focused() === "name/field"` after Ctrl-X. Going back works the same way: Enter (`onSubmit`) or Esc returns to `"home"`, and `filter/field` has the focus again. The filter's text survives because it is app state (test e).

### f. `screen()` at 60x20
This is the output of `spike/dump-screen.ts`, with example names. Rows 6, 7 and 9 start with BMP PUA glyphs (U+E5FF, U+E5FF, U+F489). Rows 2 to 4 use the supplementary PUA glyphs U+F0493 and U+F0169.
```
 0|SE/SESSION/IST · spike
 1|› filter…
 2|▌ 󰒓 blog                                             session
 3|  󰅩 web                                              session
 4|  󰒓 api                                              session
 5|
 6|   homepage                                         project
 7|   notes                                            project
 8|
 9|   shell                                             action
10|
11|
12|
13|
14|
15|────────────────────────────────────────────────────────────
16|name  󰒓 blog
17|kind  session · Sessions
18|path  ~/code/blog
19|↑↓ move ⏎ open ^R reload M-m mode ^X new esc quit
```
After three Downs (`screen-60x20-down3.txt`), the `▌` marker sits on row 6 (`homepage`), past the blank row 5.

Widths, checked in test f and with `widthOf`:
- `codePointWidth` is **1** for U+F0493, U+F0169, U+E5FF and U+F489. `widthOf("󰒓 blog") === 6`.
- `cell(2,2).text` is the glyph, and `cell(3,2)` is the space after it, so each takes one cell.
- The right-aligned tags `session`, `project` and `action` all end at column 60.
- xterm.js (headless) also drew the PTY frames with one cell per glyph.

## 3. One-file bundle
```
spike/tools/node_modules/.bin/esbuild picker.ts --bundle --platform=node --format=esm --target=node24 --outfile=dist/picker.mjs
```
- **Size:** `dist/picker.mjs` is **187,149 B** (182.8 KB), 44.6 KB with gzip -9. `--minify` gives 85,752 B. The build takes about 10 ms, with no warnings.
- **Contents:** 22 tui `dist` modules after tree shaking (`sideEffects:false`). The only imports left are `node:child_process` and `node:fs`. There is no `node:net`, because `tui/agent` is not pulled in. `import.meta.main` and top-level await survive.
- **Runs with no node_modules:** I copied it to a fresh `mktemp -d` directory. **Yes** for `node picker.mjs` and **yes** for `bun picker.mjs`, both when piped (stdout is not a TTY, so tui's plain mode writes only the last frame) and in a real PTY (section 4).

## 4. Real PTY at 60x20 (`spike/pty-run.py`, Python `pty`/`openpty`)
- **How it runs:** the child gets a controlling tty (`setsid` + `TIOCSCTTY`), `TERM=xterm-256color`, and `TIOCSWINSZ` set to 20×60. A non-interactive `sh` is the session leader and records `stty -g` before and after the app. I did it this way because macOS revokes the slave once the session leader exits.
- **Evidence:** raw output is in `spike/captures/*.raw`, and the summary in `pty-summary.txt` / `pty-results.jsonl`. `spike/tools/replay.mjs` replays the captures through `@xterm/headless`.

```
node  pick   exit=0    first_frame=88ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="picked p:notes \ue5ff notes"
node  esc    exit=0    first_frame=88ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="quit 0"
node  ctrlc  exit=130  first_frame=82ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="quit 130"
node  rex    exit=0    first_frame=76ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="picked s:alpha \U000f0493 alpha"
bun   pick   exit=0    first_frame=56ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="picked p:notes \ue5ff notes"
bun   esc    exit=0    first_frame=56ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="quit 0"
bun   ctrlc  exit=130  first_frame=51ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="quit 130"
bun   rex    exit=0    first_frame=49ms stty_restored=True raw_during=True 1049h/l=1/1 >1u/<u=1/1 2004h/l=1/1 child_stderr_on_tty=False out="picked s:alpha \U000f0493 alpha"
```
- **Alternate screen and terminal modes:** the app enters with `\x1b[?1049h\x1b[?2004h\x1b[>1u\x1b[H\x1b[2J\x1b[?1007h\x1b[14t\x1b[16t` and leaves with `\x1b[0m\x1b[?25h\x1b[<u\x1b[?1007l\x1b[?2004l\x1b[?1049l`. Frames are wrapped in `?2026h/l` (synchronized output).
  - While it runs, the tty is raw: ICANON, ECHO and ISIG all off.
  - After it exits, `stty -g` matches the value from before the run.
  - In the replay, the buffer is back to `normal`, the `$ before` line written before the run is intact, and bracketed paste and mouse tracking are off.
  - `14t`/`16t` are pixel-size queries. Nothing waits for their answers; replies come back as `reply` keys and are never typed.
- **Input handling:**
  - "pick": typing a filter and then Down and Enter selects the second match, `p:notes`, which goes to `$SPIKE_OUT` and stderr, with exit 0.
  - Esc on an empty filter exits 0, terminal restored.
  - The last alternate-screen frame decoded by the emulator matches `screen()`, including the glyphs.
- **Startup**, from spawn to the first frame containing the header, over 7 runs each (the numbers include about 5 ms of sh+stty):

  | how it was run | time to first frame |
  |---|---|
  | `node picker.mjs` | 61–69 ms |
  | `node picker.min.mjs` | 62–66 ms |
  | `node picker.ts` (unbundled) | 90–95 ms |
  | `bun picker.mjs` | 38–44 ms |
  | `bun picker.ts` | 40–42 ms |

  The very first cold Node run took 700 ms (disk cache). For comparison, `node -e 0` takes about 40 ms. **Bundling saves about 25 ms on Node.**

## 5. execFile while mounted (stand-in `spike/fake-rex`)
`fake-rex` is a sh script. It prints `fake-rex: <args>` to stderr, sleeps 200 ms, then prints JSON with the names `alpha`, `beta` and `gamma`. The pattern:
```ts
execFile(rexBin, ["session", "list", "--json"], { encoding: "utf8", timeout: 5000 }, (error, stdout) => {
  state.entries = /* parse */; state.status = `loaded ${n}`
  lastFrame?.redraw()            // frame.redraw() from an async callback; coalesced into one paint
})
```
- **Test (createTestApp):** the status reads `loading…`, typing keeps working while the child runs, and after 600 ms the list shows the new sessions and `loaded 3`.
- **PTY** (Node and Bun):
  - The app loads at start (`SPIKE_REX` set), and the rows appear about 300 ms after spawn.
  - Ctrl-R starts a second `execFile`. `alp` is typed while that child is still running, and Enter picks `s:alpha`.
  - **No TTY corruption:** the child's stderr goes to execFile's pipe and never reaches the tty (`child_stderr_on_tty=False`), the emulator frame is clean, and the tty is restored on exit.

## 6. CLI
`node_modules/.bin/tui` (→ `tui/bin/tui.js`) and `node_modules/.bin/scriptc` (→ `scriptc/launcher.mjs`) both exist. **Neither was run** (`tui build`/`check` and scriptc were not invoked). With `--omit=optional`, scriptc's native platform package is absent, so `scriptc` would try to fetch it into a per-user cache.

## Patterns to carry into the build
1. Draw the filter Input first and route movement from its `onKey`. Global shortcuts go in `runApp({ keys })`, and the app's handler always takes Ctrl-C.
2. Keep the highlight in app state, with our own ranking. Draw the list rows ourselves (including separators) and register them through `Listbox.Item` bodies, or skip Listbox entirely, since it adds little when it never has the focus. Use tui's `scrollIntoView`.
3. Switch screens by branching in `view` on a state field. Focus follows the first focusable part drawn.
4. `const code = await app.done()` (which takes over Ctrl-C), then do our own work and call `process.exit(code)`. `stop()` restores the terminal and pauses stdin.
5. Ship one esbuild ESM file (about 85–190 KB) and run it with `node` (Node ≥24) or `bun`. No node_modules are needed at runtime.
6. Tests: `createTestApp({view, keys, columns, rows})`. Use `.input(rawBytes)` for real decoding and `.advance(25)` for Esc; `.press("ctrl+r")` builds the Key directly. Read results with `.screen()`, `.cell(x,y)`, `.find(text)` and `.focused()`. Run them with `node --test file.ts`; `bun` cannot run `node:test` describe blocks outside `bun test`.

## Residual risks
- **Kitty keyboard protocol:** tui pushes `CSI >1u` at start. Whether Rex supports it, and so whether Esc arrives at once or after the 25 ms hold, is unverified. Both encodings decode the same way.
- **Alt keys on macOS:** Option sends `µ`-style characters unless the terminal is set to send Esc+key. Whether Rex sends Alt-M as `ESC m`, kitty CSI-u, or `µ` is unknown, and that decides whether Alt-M/Alt-Z work at all.
- **Glyph widths:** tui and xterm.js count PUA glyphs as 1 cell. If Rex draws a Nerd Font icon 2 cells wide, rows will shift. Only a run inside Rex can settle this.
- **Ctrl-D:** forward delete in the Input while the cursor is mid-text (see c).
- **Esc timing:** an Esc followed by a letter within 25 ms becomes Alt+letter.
- **Evidence limits:** everything above comes from a fixture PTY and xterm.js. No Rex floating pane, real `rex` CLI or Rex server was used.
- **Version:** tui 0.5.3 is experimental and 14 commits behind the repo HEAD. Pin it exactly.
- **Bundle and tests:** the spike's bundle size includes its own code (small). The tests cover behaviour on 0.5.3 only.

## Spike files (`spike/`)
- **App:** `picker.ts`.
- **Tests and probes:** `picker.test.ts` (16 tests) and `test-output.txt`; `keys-probe.ts` with `keys-probe-output.txt`; `import-check.{ts,mjs}`.
- **Screen dumps:** `dump-screen.ts`, `screen-60x20*.txt`.
- **PTY runs:** `fake-rex`; `pty-run.py`, `summarize.py`, `pty-results.jsonl`, `pty-summary.txt`; `captures/` (raw PTY output and replays).
- **Bundles:** `dist/picker.mjs` and `dist/picker.min.mjs`.
- **Tools:** `tools/` (esbuild, @xterm/headless, `replay.mjs`).

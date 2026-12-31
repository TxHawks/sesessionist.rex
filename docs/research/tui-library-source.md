# vercel-labs/tui: what the source says

Read in a clone of the repo (`git clone --depth 50`). HEAD is `908ff8e08622523a56d7da4afe9beafde61723d7` (2026-12-29). I only read the code. I ran no install, build, test or script from the clone. All paths below are relative to the clone root.

## 1. Package facts
- **Language and runtime:** TypeScript and ESM (`"type": "module"`). It needs Node `>=24` (`packages/tui/package.json` engines; the root `package.json` says the same; `.node-version` = 24). The sources import each other with `.ts` paths, and Node strips the types as it loads them (`packages/tui/bin/tui.js:5-9`).
- **Package:** `tui` 0.5.3, Apache-2.0, author Vercel Labs. The repo root is the private workspace `tui-sdk` (pnpm).
- **Exports** (`packages/tui/package.json`) are `.`, `./agent` and `./prompt`. Each has an `import` condition (`dist/*.js` plus `.d.ts`) and a `scriptc` condition (raw `scriptc/*.ts`). It ships ESM only, with no CJS. The bin `tui` is `bin/tui.js` (the CLI). The published `files` are bin, dist, examples and scriptc.
- **Dependencies:** the only runtime dependency is `scriptc ^0.6.0`, the native compiler, used by the `tui build` CLI. The library code imports nothing from it except `import type` from `@scriptc/types`. There are no native addons, no wasm, no worker_threads and no yoga. The core uses only `node:fs` `writeSync` (`src/terminal/terminal.ts:1`). `src/agent/serve.ts:1-4` uses `node:fs`, `node:net`, `node:os` and `node:path`, but only through the opt-in `tui/agent` entry. The one dynamic `import()` is in `bin/tui.js`, which is the CLI, not the library.
- **npm** (`npm view tui --json`, read-only): latest is 0.5.3, published 2026-12-17. Versions go 0.4.0 → 0.5.3. The package has 301 files and is 2.59 MB unpacked. Its `gitHead` is `288efd5`, which is in the clone and is 14 commits behind HEAD (26 files changed in `packages/tui/src`, +2308/−1349). **So the published package is older than the repo HEAD.** If you need anything from those 14 commits, pin to a git SHA.
- `scriptc` installs a platform package, and may download one from registry.npmjs.org on the first build (CHANGELOG 0.5.3, "Builds" section). That matters only if we use `tui build`.

## 2. Public API
Everything is exported from `packages/tui/src/index.ts` (325 lines). The main pieces:
- **App:** `runApp(options: AppOptions)` (`src/app/app.ts:1099`). `AppOptions` is at `app.ts:63-166`:
  - `view(frame)` redraws the whole screen in immediate mode. It runs again when something changes, and changes are coalesced.
  - `keys?(key, frame) => boolean` gets the keys that no focused part took.
  - Streams and display: `input`/`output` (custom streams), `colors`, `theme`, `glyphs`, `spacing`.
  - `rows` makes the app inline below the cursor instead of using the alternate screen.
  - Other options: `fps`, `heldKeys`, `mouse` (default false), `keyDelays` (Esc 25 ms, sequence 250 ms), `onSignal`, `agent`.
- **Handle `runApp` returns** (`app.ts:1325-1400`):
  - `stop()` restores the terminal and finishes with code 0.
  - `exit(code)` restores the terminal and calls `process.exit`.
  - `done()` returns a promise of the exit code. Calling it "takes over Ctrl+C": the terminal is given back and the promise settles, instead of the process exiting.
  - `redraw()` and `focus(id)`.
- **Layout:** a `frame.rect` plus `split(rect, "rows"|"columns", sizes, gap)`. Negative sizes are fractions, e.g. `[-1, 1]` means "the rest, then 1 row". There is also `center`. It is rectangle maths, not flexbox.
- **Components** follow a Root/part pattern, like Radix (`index.ts:296-325`): `Input`, `Textarea`, `Listbox`, `ScrollArea`, `Select`, `Table`, `Tree`, `Tabs`, `Dialog`, `Form`, `Button`, `Switch`, `Slider`, `RadioGroup` and `CheckboxGroup`. Drawing functions include `text`, `drawBox`, `drawMatches` and `createFilter`/`findMatch` (fuzzy matching). Behaviors include `createKeymap`, `createInputHistory`, list keys and typeahead.
- **`InputProps`** (`src/components/input.ts:18-40`): `value`/`defaultValue`, `onValueChange`, `placeholder`, `onSubmit(value, key)` (Enter typed on its own), `disabled`, `readOnly`, `selectable`, `error`, `description`, `required`, `maxLength`. Editing is in `src/behaviors/text-editing.ts`: the cursor moves by grapheme cluster, and Alt+B, Ctrl+Left, Ctrl+W and Alt+Backspace work by word (CHANGELOG 0.5.1/0.5.3).
- **`ListboxProps`** (`src/components/listbox.ts:31-65`): `items` (`{value,label}`), `value`, `onValueChange`, `highlighted`/`onHighlight`, `loop` (default true), `activation` ("manual" by default, so Enter or Space picks), `selectionMode`, `anchor`. The list scrolls inside the rect it is given.
- **Focus:** Tab and Shift+Tab move between parts in `tabIndex` order and then draw order. A part that accepts Tab gets it first (`app.ts:366`, `484`, `962-965`). `frame.focus(id)` moves the focus in code.
- **Key shape** (`src/terminal/keys.ts:2-112`): `{name, text, base, event, ctrl, alt, shift, newline?, mouse?, alone}`.
  - `name` is one of `char`, `enter`, `newline`, `tab`, `backspace`, `delete`, `escape`, the four arrows, `home`, `end`, `pageup`, `pagedown`, `f1`–`f12`, `paste`, `copy`, `reply`, `mouse`, and a few more.
  - Control bytes are mapped in `controlKey` (`keys.ts:196-214`). 0x0d is `enter`, 0x09 is `tab`, 0x7f is `backspace`. Any other control byte is a `char` with `ctrl:true`, so **Ctrl+R = `{name:"char", text:"r", ctrl:true}`**.
  - A bracketed paste arrives as one `paste` key with the whole text, and it never acts as keys.
  - A lone Esc is held for 25 ms before it is delivered.
  - `matchesShortcut(key, "ctrl+r")` is a helper for matching.
  - When it enters, the library turns on the kitty keyboard protocol level 1 (`CSI >1u`) and bracketed paste.
- **Terminal handling** (`src/terminal/terminal.ts`):
  - It enters with `\x1b[?1049h\x1b[?2004h\x1b[>1u\x1b[H\x1b[2J` and leaves with `\x1b[0m\x1b[?25h\x1b[<u\x1b[?1007l\x1b[?2004l\x1b[?1049l` (lines 157-160).
  - It sets raw mode only when `isTTY` (lines 382-386).
  - On SIGHUP, SIGINT, SIGQUIT or SIGTERM it restores the terminal, runs `onSignal` (waiting up to 2 s), then exits with the signal's code (lines 223-257, 660-686).
  - **If stdout is not a TTY, or `TERM=dumb`, it switches to "plain" mode**: just the frames' text, with no alternate screen and no escape sequences (lines 128-141).
  - It redraws on resize (lines 633-639).
  - Ctrl+Z suspends.
- **Ctrl+C:** an unhandled Ctrl+C calls `interrupt(130)` (`app.ts:1420-1426`). That restores the terminal and calls `process.exit(130)` straight away, unless `done()` was called, in which case only `process.exitCode` is set (`app.ts:1311-1323`). An app can catch Ctrl+C first through a focused part or the `keys` callback.
- **Colour:** `colorDepthOf(env)` (`src/cells/renderer.ts:826-838`) checks, in order: `NO_COLOR` gives none; `COLORTERM` truecolor or 24bit gives truecolor; `TERM` containing `256color` gives 256; anything else gives 16. You can override it with `colors`.
- **Width** (`src/text/width.ts`, data from Unicode 17.0.0 in `width-data.ts:304`):
  - East Asian Ambiguous characters are 1 column by default (`codePointWidth(cp, ambiguousWidth=1)`, `width.ts:60-69`).
  - The Private Use Area U+E000–U+F8FF is in the ambiguous table (`width-data.ts:160`), so Nerd Font glyphs count as **1 column**.
  - The zero-width ranges (from `width-data.ts:7`) hold combining marks.
  - Text is segmented into grapheme clusters (`clusterAt`/`clusterWidth`); emoji and pictographic characters are handled. A lone surrogate is drawn as U+FFFD.

## 3. Test utilities
`createTestApp(options & {columns?, rows?, graphics?, background?, cellSize?, pixelSize?})` is at `src/app/app.ts:1512`, and the object it returns starts at `app.ts:1576`. It writes nothing to the terminal. Its methods:
- `press(shortcut)` (`app.ts:1581`): raw sequences such as `"\r"`, `"\x1b[B"` or a bracketed paste.
- `type(text)` (`1586`).
- `screen()` (`1591`): the screen as lines with trailing spaces trimmed.
- `click(x,y)` (`1616`), `find(text)` (`1627`), `cell(x,y)` (`1652`, returns the text and style), `advance(ms)` (`1679`, moves the clock, which flushes a pending Esc), `resize(cols,rows)` (`1719`), `focus(id)`, `focused()`, `copied()`.
- `createKeyReader` can be tested on its own.

Example usage is in `packages/tui/test/test-app.test.ts:1-40`. The test runner is plain `node --test packages/tui/test/*.test.ts`.

## 4. Examples
There are 46 files in `examples/`. Smallest first: `hello` (38 lines), `agent`, `table`, `chat`, `prompt` (64, the clack-style `text`/`select`/`confirm` prompts from `tui/prompt`), `selection`, `keys` (104, a key inspector), `motion`, `markdown`, `picker` (138). The rest include `finder`, `dashboard`, `components`, `layout`, `unicode`, `events` and others.

The smallest example with an input and a list is `examples/picker.ts:25-56`:
```ts
const [left, right] = split(body, "columns", [-1, -1], 1)
const [search, results] = split(left, "rows", [1, -1])
Input.Root(frame, { id: "search", label: "Filter", value: state.query, placeholder: "Filter",
  onValueChange: (value) => (state.query = value) }, (root) => Input.Field(root, search))
const items = state.fruits.filter((f) => f.toLowerCase().includes(state.query.toLowerCase()))
  .map((fruit) => ({ value: fruit, label: fruit }))
Listbox.Root(frame, { id: "fruits", label: "Fruit", items,
  onValueChange: (value) => { state.picked.push(`Picked ${value}`); app.redraw() } },
  (root) => Listbox.Content(root, results))
```
The README's minimal Listbox app is at `README.md`, "Build an app".

## 5. Maturity
- The shallow clone covers 2026-12-14 to 2026-12-29 (50 commits, the depth limit), and the npm history goes back to 0.4.0. It is very active: 0.5.0–0.5.3 all came out in December.
- The README calls it a "Vercel Labs experiment … its API will change before 1.0".
- There are 314 `@experimental` tags in `src`, and **0** TODO/FIXME/HACK markers.
- The CHANGELOG has long lists of fixes for each patch release.
- The source is about 30.6k lines, and there are about 100 test files.

## 6. Node 26, Bun and bundling (inferred from the source; nothing was run)
- **Node 26:** this should work. It needs Node ≥24 and uses only standard `process.stdin`/`stdout` features (`setRawMode`, the `resize` event, `writeSync(fd)`, signals).
- **Bun 1.4 and Deno:** these will probably work, because Bun runs `.ts` with `.ts` imports natively. The risks are differences in `process.stdin.setRawMode`, signal handling and `writeSync(process.stdin.fd, …)` (bracketed paste, `terminal.ts:403`). None of this has been verified.
- **Bundling:** pure TypeScript plus `node:` builtins, with no addons, wasm or workers, so `bun build` or esbuild into one ESM file, or `bun build --compile`, looks feasible. Bundle from the `dist` JS or from the `.ts` sources. Leave out `tui/agent` unless needed (it adds `node:net`). The width tables are module-level arrays (`width.ts:11-32`), so there is no data file to load at runtime.
- The project's own route to native is `scriptc` (`tui build`), which needs clang and a linker.

## Residual risks
- I did not run anything, so runtime behaviour under Bun/Node 26 and bundling are inferences from the source.
- npm 0.5.3 is 14 commits behind HEAD.
- The API is marked experimental and changes quickly.
- PUA glyphs count as 1 column: if a terminal draws a Nerd Font icon 2 columns wide, the layout will drift.
- Ctrl+C exits the process by default; call `done()` or handle the key to clean up first.
- Plain mode switches on automatically when stdout is not a TTY. That matters for how Rex's floating pane runs the app; a PTY is expected there.

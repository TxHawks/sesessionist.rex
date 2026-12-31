# Research: vercel-labs/tui (for the sesessionist-tui Rex plugin)

Researched 2026-12-30. Repo at HEAD of `main` (last push 2026-12-29), npm `tui@0.5.3`.
Labels: **[direct]** = the source says it; **[interp]** = my reading of the source; **[inference]** = my conclusion, not stated anywhere.

## Summary
`vercel-labs/tui` is a **TypeScript library for Node.js ≥ 24**. It uses an **immediate-mode** model: `runApp({ view, keys })` redraws the whole screen from your state on each frame and diffs the cells. It is **not React or Ink**. It ships the parts we need: `Listbox`, `Input`, `Form`, `Dialog`, `ScrollArea`, `Select`, `Tabs`, a keymap, focus handling, Unicode 17 widths, and a headless `createTestApp` that can press keys and read the screen. You can run an app with `node app.ts` or compile it with **scriptc** into a single native executable (~2 MB, starts in ~2 ms). scriptc supports `child_process` `spawn`/`execFile`, with some limits. The project is a **Vercel Labs experiment** at 0.x, three and a half weeks old: 10 releases between 2026-12-04 and 2026-12-17, ~1,040 stars, 15 open issues and PRs. The README says the API will change before 1.0.

## Findings

### 1. What it is
1. **Claim:** It is a TypeScript library with an immediate-mode model. `runApp` calls `view(frame)` to draw the whole screen from your state and writes only the cells that changed, inside synchronized output. There is no React reconciler and no JSX. Components are functions, e.g. `Listbox.Root(frame, props, (root) => Listbox.Content(root, rect))`. **Sources:** [README](https://github.com/vercel-labs/tui), [Rendering model](https://tui-sdk.dev/docs/concepts/rendering-model). **Support:** direct. **Confidence:** high.
2. **Claim:** The npm package is named **`tui`**. `latest` is **0.5.3**, published 2026-12-17T23:53Z. The license is Apache-2.0, the author is "Vercel Labs", and the npm maintainers are `ctate` (Chris Tate) and `strangle`. Its only runtime dependency is `scriptc ^0.6.0`. **Sources:** [npm registry JSON](https://registry.npmjs.org/tui), `packages/tui/package.json`. **Support:** direct. **Confidence:** high.
3. **Claim (name trap):** The `tui` name on npm used to belong to an unrelated, deprecated package: basarat's "Typed UI", version **1.0.0**, from 2015. A range like `tui@^1` or `tui@1` would install that old package. Pin `0.5.x` exactly. **Sources:** [npm registry JSON](https://registry.npmjs.org/tui) (the `1.0.0` entry is marked deprecated). **Support:** direct; the advice to pin is my inference. **Confidence:** high.
4. **Claim:** Release cadence: 0.1.0 (placeholder) on 12-04, then 0.2.0 on 12-05, 0.2.1 on 12-05, 0.3.0 on 12-07, 0.4.0 on 12-08, 0.4.1 on 12-08, 0.5.0 on 12-11, 0.5.1 on 12-14, 0.5.2 on 12-14 and 0.5.3 on 12-17. There has been no release since 12-17, but commits continue (last push 12-29). Minor versions have included breaking changes to the default look and to mouse semantics (0.4.0). **Sources:** npm `time` field, `CHANGELOG.md`. **Support:** direct. **Confidence:** high.
5. **Claim:** It is marked experimental. The README carries a "Vercel Labs Experiment" badge and says "tui is experimental, and its API will change before 1.0". Exported functions carry `@experimental` JSDoc. GitHub API figures: created 2026-12-05, 1,040 stars, 49 forks, `open_issues_count` 15 (this counts PRs as well as issues). **Sources:** README, [GitHub API](https://api.github.com/repos/vercel-labs/tui), `src/text/width.ts`. **Support:** direct. **Confidence:** high.
6. **Claim:** There is no React or Ink layer. Layout uses rect helpers, not flexbox: `split(rect, "rows"|"columns", sizes, gap)` takes fixed sizes, negative numbers as shares of the remaining space, or `{cells, percent, min, max, grow}`. Other helpers are `align`, `inset` and `center`. **Sources:** [App reference](https://tui-sdk.dev/docs/reference/app). **Support:** direct. **Confidence:** high.

### 2. API surface relevant to us
7. **Claim:** **App root, exit and cleanup.**
   - `runApp(options)` returns `{ stop(), exit(code), done(), redraw(), focus(id), focused(), … }`.
   - `done()` resolves with the exit code once the terminal has been restored: 0 for `stop()`, the code passed to `exit`, or 130 for an unhandled Ctrl+C. Without awaiting `done()`, an unhandled Ctrl+C exits the process immediately with 130.
   - `onSignal` runs after the terminal is restored on SIGHUP, SIGINT, SIGQUIT or SIGTERM, and is awaited for up to 2 s.
   - The alternate screen is the default. `rows: n` draws inline below the cursor instead.
   - `output` can be any writable stream, e.g. `process.stderr`, which keeps stdout free for data.

   **Sources:** [App reference](https://tui-sdk.dev/docs/reference/app). **Support:** direct. **Confidence:** high.
8. **Claim:** **Components we need.**
   - `Listbox`: single or multiple selection, typeahead, `anchor`, and custom `Item` bodies.
   - `Input`: shell-style editing, `value`/`onValueChange`/`onSubmit`, `placeholder`, `maxLength`, `onKey`; when focused it sets `frame.cursor`.
   - `Textarea`.
   - `Form`: labelled fields, `required`, `validate`; it draws errors and focuses the first invalid field.
   - `Dialog`: modal, traps focus, restores focus on close, and Escape closes it via `createDismiss`.
   - `Select`, `RadioGroup`, `CheckboxGroup`, `Tabs`, `Table`, `Tree`, `ScrollArea` (virtualised with `total`), `Button`, `Switch`.
   - `definePrimitive` for custom components.
   - `tui/prompt` (inline text, select, confirm and similar prompts) is not needed in full-screen mode.

   **Sources:** README, CHANGELOG 0.5.0, `apps/docs/snippets/form.ts`, `examples/picker.ts`. **Support:** direct. **Confidence:** high.
9. **Claim:** **Keyboard.**
   - A key goes to the focused part first, then to the app's `keys(key, frame)` callback, which returns `true` when it handled the key.
   - `Key` has `{name, text, base, ctrl, alt, shift, event, alone, mouse}`. `alone` lets an app ignore a `y` that arrived inside a paste.
   - `matchesShortcut(key, "ctrl+k")` tests one shortcut.
   - `createKeymap` gives scoped bindings with `when` conditions, plus `help()` and `drawHelp()` for a footer line.
   - A lone Esc is delivered after `escapeDelay`, 25 ms by default.
   - A paste arrives as a single `paste` key through bracketed paste.
   - Ctrl+C quits only "when nothing else takes the key".

   **Sources:** [Input concepts](https://tui-sdk.dev/docs/concepts/input), [Keybindings](https://tui-sdk.dev/docs/concepts/keybindings), [Utilities](https://tui-sdk.dev/docs/reference/utilities). **Support:** direct. **Confidence:** high.
10. **Claim:** **Focus.** The first focusable part drawn takes the focus, so an `Input` must be drawn before a `Listbox` or `ScrollArea` or typing will not reach it. Other controls: `autoFocus`, `tabIndex`, Tab and Shift+Tab, `app.focus(id)`, `focusable: false`, and `onFocus`/`onBlur` callbacks that report a reason. **Sources:** Input concepts. **Support:** direct. **Confidence:** high. For our picker this means drawing the filter `Input` first and driving the list's highlight from Up and Down; see the next item.
11. **Claim:** **Filter field with a list (our main pattern).** `examples/picker.ts` does almost exactly this: an `Input` filters a `Listbox` with a plain `includes()` check, next to a `ScrollArea` log, with a `Dialog` for adding an item. `examples/finder.ts` is a command palette over 12,480 entries that uses `findMatch`, `Input`, `Listbox` and `Dialog`. **Sources:** `examples/picker.ts`, `examples/finder.ts`, [Examples](https://tui-sdk.dev/docs/examples). **Support:** direct. **Confidence:** high. **[inference]** We have not checked how picker.ts routes Up and Down to the list while the `Input` has focus. Tab moves focus between them; the keys path is the likely route but is unverified. A spike should confirm this, or use `Listbox`'s controlled highlight from the app's `keys` callback.
12. **Claim:** **The library has no fuzzy matching.** `createFilter` and `findMatch` do contiguous substring search with smart case: a lowercase query ignores case. 0.5.3 says `createFilter` "uses two-way string matching". `drawMatches` highlights the matched text. **Sources:** CHANGELOG 0.5.3, [Drawing reference](https://tui-sdk.dev/docs/reference/drawing), [Long lists](https://tui-sdk.dev/docs/guides/long-lists). **Support:** direct for smart case; substring-only is my interpretation of "two-way string matching" plus the `findMatch` signature. **Confidence:** medium-high. We will need our own fuzzy scorer, or we can reuse the reference launcher's.
13. **Claim:** **Mouse is opt-in.** `mouse: false` is the default, which keeps the terminal's native selection and lets alternate scroll send the wheel as arrow keys. `true` enables clicks, motion and the wheel. `{motion:false}` enables clicks and the wheel only. `frame.mouse` switches capture at runtime. **Sources:** Input concepts. **Support:** direct. **Confidence:** high.
14. **Claim:** **Resize and colours.** A resize triggers a redraw on its own (`bindTerminal` `onResize`; `runApp` redraws). Colour depth is read from the environment, or set with the `colors` option. A `Theme` maps roles (`primary`, `muted`, `highlight`, `selected`, `match`, `border`, `surface`, …) to styles and can be merged with `mergeThemes`. `Glyphs` can be swapped wholesale, e.g. `asciiGlyphs`. A `"auto"` surface tints the terminal's reported background. **Sources:** App reference. **Support:** direct. **Confidence:** high.
15. **Claim:** **Unicode width.** Widths come from Unicode 17 tables, and grapheme clusters are kept whole.
    - **Private Use Area (Nerd Font glyphs)** is in the *ambiguous* table: U+E000–F8FF, U+F0000–FFFFD and U+100000–10FFFD. It is therefore **measured as 1 column by default**, or 2 when `ambiguousWidth` is 2, which applies to all ambiguous characters.
    - **Combining marks** are in the zero-width table.

    **Sources:** `packages/tui/src/text/width-data.ts`, `src/text/width.ts`, [Text reference](https://tui-sdk.dev/docs/reference/text). **Support:** direct (read from the generated tables). **Confidence:** high. **[inference]** If Rex draws some Nerd Font glyphs two cells wide, the layout would be off by one. tui 0.5.1 places the cell after a wide character or cluster with an explicit cursor move, which limits how far a mismatch can spread, but only a test in Rex can settle this. Open issue #279 and PR #280: with `ambiguousWidth = 2`, several components (Listbox, Tabs, Select, …) still measure at width 1 and cut text. So **do not set `ambiguousWidth=2`**. Clusters are drawn in the order they have in the string.
16. **Claim:** **Running child processes while the UI is mounted.** The docs have no specific API or guidance for this. On Node, `child_process.execFile`/`spawn` with piped stdio does not touch the TTY [inference]. Under scriptc, `child_process` is supported: `spawn`, `exec`, `execFile` and `fork`, and `util.promisify(execFile)` is converted at compile time. One constraint: a callback-form `exec`/`execFile` takes an inline options object (`encoding: "utf8"`, `maxBuffer`, `cwd`, `env`, `timeout`, `shell`). **Sources:** [scriptc Limitations](https://scriptc.dev/docs/limitations), [scriptc platforms](https://scriptc.dev/docs/platforms). **Support:** direct for scriptc support; interp/inference for UI interaction. **Confidence:** medium. Handing the terminal to an *interactive* child, such as `$EDITOR`, has no documented API. Suspend and resume via Ctrl+Z exist: the changelog mentions SIGCONT handling and restoring the mouse mode.

### 3. Runtime needs and limits
17. **Claim:** It needs **Node.js ≥ 24**, from the `engines` field, because it runs `.ts` directly through Node's type stripping. The package has no native Node addons. **Bun and Deno are not mentioned anywhere** in the docs. **Sources:** package.json, [Installation](https://tui-sdk.dev/docs/installation). **Support:** direct; Bun compatibility is unknown. **Confidence:** high.
18. **Claim:** **Standalone executable.** `npx tui build [entry]` (wrapping `scriptc build`) produces one native executable. Building needs clang and a linker, and scriptc requires macOS 15+ on arm64/x64, Linux, or Windows x64. scriptc supports "a subset" of JS/TS and Node APIs and reports unsupported code at build time; `tui check` and `scriptc coverage` show this ahead of a build. When the platform package is missing, the first build downloads it from registry.npmjs.org, checks its hash, and caches it per user. **Sources:** README, Installation, CHANGELOG 0.5.3, [scriptc docs](https://scriptc.dev/docs). **Support:** direct. **Confidence:** high. **[inference]** `bun build --compile` is irrelevant here; scriptc is the supported route. For Amber packaging, choose between shipping a prebuilt binary (per architecture) and running under the user's Node 24.
19. **Claim:** **Startup time.** These are the project's own figures for a 200×60 screen on Apple Silicon: the scriptc build reaches its first frame in **1.7 ms**, Node 24 in **94 ms** and Node 26 in **108 ms**. Peak memory is 3.6 MB native versus about 100 MB on Node. **Sources:** [Performance](https://tui-sdk.dev/docs/guides/performance). **Support:** direct, but self-reported. **Confidence:** medium.
20. **Claim:** **Known limitations and bugs.**
    - With `ambiguousWidth=2`, text is mismeasured (#279/#280, open).
    - The SS3 keypad and CRLF are mis-decoded; a fix is open in PR #281. Keypad Enter in application mode may arrive as an unknown key.
    - Default stdin and stdout listeners are not removed when the app leaves; a fix is open in PR #257. **[inference]** This matters if we tear the UI down and keep the process running.
    - The full test suite fails on Windows (SIGCONT).
    - tmux: images use passthrough. Rex was special-cased for kitty graphics (0.5.0) and Windows images (0.5.1), so the authors know about Rex.
    - Held-key release needs the kitty keyboard protocol. `keyEvents` asks for press, repeat and release events.
    - No IME documentation was found. Small terminals: `split` respects minimums, and the examples launcher needs at least 96 columns for its side pane.

    **Sources:** [open issues/PRs](https://api.github.com/repos/vercel-labs/tui/issues?state=open), CHANGELOG. **Support:** direct for listed items; IME is unknown. **Confidence:** medium.

### 4. Testing
21. **Claim:** `createTestApp(options)` runs the same `view`/`keys` without a terminal and works under `node --test`. It accepts every `runApp` option plus `columns` and `rows`. Methods:
    - `press("down"|"enter"|"ctrl+k"|"escape")`, `type(text)`, and `input(raw)` for raw bytes or bracketed paste.
    - `screen()` (lines of text), `find(text)`, `cell(x,y)` (style attributes).
    - `click` and `wheel`, `advance(ms)` (also flushes a held Esc), `resize(c,r)`, `focus` and `focused()`, `settle()`.
    - `createAgent(app)` with `snapshot()` lists every component's state.

    **Sources:** [Testing guide](https://tui-sdk.dev/docs/guides/testing), App reference. **Support:** direct. **Confidence:** high. **[inference]** Escape tests must call `advance(25+)` or set `keyDelays: {escapeDelay: 0}`, because a lone Esc is held for 25 ms.

### 5. Examples resembling our app
22. `examples/picker.ts`: an Input filters a Listbox, with Tabs, a ScrollArea log, a Dialog for adding an item, and an agent server. `examples/finder.ts`: a command palette with Input, Listbox, Dialog and `findMatch`, over 12,480 entries. `examples/components.ts`: Listbox, Tabs, Input, Table and Dialog on one screen. `examples/driven.ts`: a file picker. `deploy`: an inline list, checkboxes, an input, then steps. The `npx tui` launcher itself is a filterable list with a side pane, and Escape clears the filter, then quits. That last behaviour is close to what we want. **Sources:** [Examples](https://tui-sdk.dev/docs/examples), [Installation](https://tui-sdk.dev/docs/installation). **Support:** direct. **Confidence:** high.

### Announcements and coverage
23. There is no vercel.com blog post. The launch was a GitHub repo, the docs site https://tui-sdk.dev, and a post on X that third parties cite. Third-party coverage: [flaviocopes.com/tui](https://flaviocopes.com/tui/) (attributes it to Chris Tate at Vercel Labs), [dishantsharma.dev](https://dishantsharma.dev/blog/vercels-tui-makes-terminal-apps-fast-not-how-you-think-1ij8) (says it landed 2026-12-05), and mrkeyoor.com (reports a quickstart import failure that 0.2.1 fixed). **Support:** direct from search snippets. I did not fetch these pages in full. **Confidence:** medium.

## Contradictions
- The README says the native binary is "2.2 MB stripped" and uses "about 4 MB vs 93 MB" of memory. The Performance page says 1.7 MB and 3.6 MB vs 101 MB. The two were measured with different scriptc and Node versions; neither number affects our decision.
- The README says to install with `npm install tui`, but the npm `tui` name also carries the deprecated 1.0.0 version (finding 3). This is not a contradiction, but it is a trap.
- The repo name resolved as expected. One oddity: the root `package.json` is named `tui-sdk` and is private; the published package is `packages/tui`.

## Missing evidence
- How Up and Down reach a `Listbox` while an `Input` has focus in `picker.ts`/`finder.ts` (I did not read them fully).
- Bun or Deno support, IME composition, and how tui behaves in a very small Rex floating pane (e.g. 40×10).
- Whether scriptc compiles everything we need (`child_process` with `env`/`cwd`, `fs` for state, JSON) without diagnostics. `npx tui check` on a spike would answer this.
- How Rex draws Nerd Font PUA glyphs (1 or 2 cells) compared with tui measuring them as 1 column.
- Any API for handing the TTY to an interactive child process and taking it back.
- Kitty keyboard protocol: not confirmed whether `runApp` enables it by default or only under `heldKeys`/`keyEvents`.

## Sources
- Kept: vercel-labs/tui repo (README, CHANGELOG, package.json, docs MDX, examples, `src/text/width*.ts`), the primary source. Only read, nothing executed.
- Kept: npm registry JSON for `tui`: versions, dates, maintainers, the 1.0.0 trap.
- Kept: GitHub API repo and open-issues endpoints: stars, open issues, known bugs.
- Kept: tui-sdk.dev docs (app, input, keybindings, text, testing, performance, long lists, drawing, examples).
- Kept: scriptc.dev Limitations and Platforms pages, for `child_process` under native builds.
- Deprioritized: flaviocopes, dishantsharma/dev.to, mrkeyoor, thebrowser.dev. These are secondary, and I used only their search snippets.
- Rejected: awesomerepos, reporank, linkedin, reddit. They are aggregators or social posts with no added facts.

## Next steps
1. Build a spike in this repo: pin `tui@0.5.3`, and on Node 24 put an Input over a Listbox with a details pane. Check Up and Down routing, Escape (clear the filter, then quit), Ctrl+C with `await app.done()`, and `execFile` against a stand-in `rex`. Then run `npx tui check` to confirm scriptc compiles it.
2. Decide on packaging: a scriptc binary per architecture (needs clang to build) or `node app.ts` (needs Node ≥ 24 on PATH inside Rex).
3. Write our own fuzzy matcher (or port the reference launcher's) and test it with `createTestApp`.

# sesessionist.rex

SE/SESSION/IST, a session launcher for Rex: an Amber-installable plugin with a
[vercel-labs/tui](https://github.com/vercel-labs/tui) interface. The interface's
design is in `docs/briefs/columns/design.md`; research in `docs/research/`; checks against a
real Rex server in `docs/native-evidence.md`.

The user's manual is `README.md` and the pages in `docs/guide/`: `configuration.md`,
`screens-and-keys.md`, `new-sessions.md`, `startup-command.md`, `troubleshooting.md` and
`files-and-limits.md`. Keep it true when keys, texts, options, paths or requirements change:
each fact lives in one page, and the messages quoted in `troubleshooting.md` follow the source.

## Layout

- `lua/sesessionist/` Rex side (Lua 5.1): `init.lua` the action, `definitions.lua` the
  validator. `libexec/ownership` (POSIX sh) keeps its record of which pane is the launcher's.
- `bin/sesessionist` launcher entry (POSIX sh). `bin/sesessionist-startup` optional
  Startup command (Bash, for `exec -l`): it offers the launcher in a quiet sole home terminal
  and then becomes the login shell, unless it closes its session after a switch or no
  shell can be run. `libexec/startup` is a link to it, the path for
  users' settings and wrappers.
- Both entries source `libexec/runtime.sh`, which execs the native build, `dist/sesessionist`, if
  it's there, or picks the runtime (`$SESESSIONIST_RUNTIME`, else Node ≥ 24 or Bun from
  PATH/Homebrew) and execs `dist/sesessionist.mjs`
  (`… startup` for the Startup command). On failure they print a message and wait for
  Enter, because the floating pane would otherwise vanish.
- `src/` TypeScript app, started by `src/main.ts`:
  - `app/` command line, context, the controller (main loop, messages), `display.ts` (the screen
    that's shown, waits, keys), a draft's steps
    and the way back to one (`steps.ts`), and in `hooks/` one file per feature flow
  - `ui/` the screens. `frame.ts` draws what's around them all: rail, bar, details, footer.
    `draw.ts` has the colours, the pen and the pictures of layouts, and knows no places. Each
    file starts with a guide.
    - `list.ts` a list or a text field in the frame: home (`home.ts`), launch history
      (`history.ts`), layout and name (`adhoc.ts`), worktrees and branches
    - `folders.ts` the folder screen, with `folder-preview.ts`; `clone-form.ts` the form before
      it. They use the frame themselves. `clone.ts` is what follows them
    - `sheet.ts` what comes over a screen: `message.ts`, `wait.ts`, `confirm.ts`
    - `outcome.ts` what you'd get, as facts and a picture; `draft.ts` the same for a launch in
      the making, with its steps
  - `folders/` finding folders and a glance into them, without drawing (`finder.ts` is its
    interface), and how a path is written on every screen (`written.ts`)
  - `definitions.ts`, `catalog/` home rows and ranking, `state/` history
  - `launch/`, `switch/` the flows; `jobs/` detached requests, which outlive the pane;
    `rex/` the Rex CLI and what may follow each answer (`policy.ts`)
  - `git/`, `worktrees/`, `clone/` everything that runs Git; `startup/` the Startup command
  - `types.ts` is shared and only the coordinator changes it
- On screen, a preset of the definitions is a **layout**. Only errors about the definitions
  themselves say preset, as the code, the IDs and the history file do.
- `dist/sesessionist.mjs` the **committed** bundle Rex runs. This is the final packaging:
  no build step, `node_modules` or download at install.
- `dist/sesessionist` the native build, not committed. See [The native build](#the-native-build).
- `THIRD_PARTY_NOTICES.md` covers what the bundle contains (`tui`, and the Unicode data in it).
  Update it when `tui` is upgraded or another package gets bundled.
- `test/unit/*.test.ts`, `test/lua/*_test.lua`, `test/e2e/*.test.ts`, and in `test/support/`
  what they share: fixtures, a terminal, and reading a screen (`screen.ts`) or a sheet (`sheet.ts`).
- `scripts/build.mjs` makes the bundle, `scripts/build-native.sh` the native build.
- `.github/workflows/release.yml` tests every push to `main` and releases its native build as
  `build-<commit>`. `libexec/fetch-native` downloads that, as the `build` of a user's Amber entry.

## Commands

Use pnpm, not npm. Arguments for a script follow its name without a `--`, which pnpm would pass on.

- `pnpm install --frozen-lockfile --no-optional` install (see Dependencies).
- `pnpm run build` bundle `src/main.ts` → `dist/sesessionist.mjs`. Run it after any
  change under `src/` or to `scripts/build.mjs`, and keep `dist/` in the same change.
- `pnpm run check:bundle` rebuild in memory and byte-compare with `dist/`; fails with
  "out of date". The build is deterministic (relative paths, no timestamps), but its comments
  contain the packages' paths in `node_modules`: an npm install gives other bytes.
- `pnpm run typecheck`, `pnpm test` (unit), `pnpm run test:lua`, `pnpm run test:e2e` (builds first).
  They need Node ≥ 24, `git`, `luajit` (or `LUAJIT=/path`) and `python3` (pseudo-terminal).
- `pnpm run check` all of the above; `check:bundle` runs first because `test:e2e` rebuilds `dist/`.
- `pnpm run build:native`, and `pnpm run test:e2e:native`, which builds it and runs the same tests with
  it. They need the packages that [The native build](#the-native-build) says.

## Dependencies

Always install with `--no-optional`, except to make [the native build](#the-native-build): `tui` →
`scriptc` lists a 227 MB native CLI (`@scriptc/cli-*`) as an optional dependency that only
`tui build` uses. Without optional packages, the toolchain is pure JavaScript: **esbuild-wasm** (not `esbuild`, whose binary is an
optional package) and **TypeScript 6.0.x** (TypeScript 7 ships its compiler as optional
platform packages). `pnpm-lock.yaml` still records the optional packages. `tui` is pinned
to exactly 0.5.3. Install only inside this directory.

## The native build

`tui build` compiles `src/` with `scriptc` into an executable of about 10 MB, for macOS on Apple silicon.
It isn't Node: it accepts a part of TypeScript, and runs some of that differently.

- To make it, copy the checkout to a new `mktemp -d /tmp/…` directory and install there with
  `pnpm install --frozen-lockfile`. It needs macOS 15 and clang from the Xcode Command Line Tools.
  `pnpm exec tui check src/main.ts` only lists what doesn't compile, and warns of what can differ.
- The launcher uses it unless the bundle is newer. So `pnpm run build` puts the bundle back in use.
- Run `test:e2e:native` after changes in `src/`: the unit tests and `tsc` know nothing of this. These
  compiled, and failed there:
  - **An object is copied when its type changes** (warning SC6001), and the copy has only the new
    type's fields. A narrower type, also an inferred one, loses the others: annotate it. `===`, `indexOf`
    and writes don't see the original.
  - The same goes for what a generic function gets when it's in another function or behind an interface.
    That's why `AppApi` and `Display` are classes. Don't take their methods off the object.
  - `process.env` given to a function is a copy. Write to `process.env` itself.
  - `Intl` and `toLocaleString` need a 7 MB file next to the executable. The build script refuses them.
  - `spawn` passes on no descriptors above 2.
- The tests' recorder of publications (`test/support/fixture.ts`) can't be loaded into it. "Exactly
  once" is only tested with the bundle.

## Writing code and tests

- Node runs `.ts` directly by type stripping: relative imports carry the `.ts`
  extension, type-only imports use `import type`, and only erasable syntax is allowed
  (no `enum`, `namespace` or parameter properties). `tsc` enforces this.
- Tests: `node --test` with `node:assert/strict`; every test must be able to fail for a
  real defect. Cite the inventory IDs (A12, B8…) at the top of each test file.
- Lua tests run one file per `luajit` process from the repo root with
  `package.path = ./lua/?.lua;./lua/?/init.lua;./test/lua/?.lua`; a file fails by raising.
- `parseDefinitionsJson` returns null-prototype `presets`/`projects`: their key order
  means nothing (only `project_order` does), and `{ ...x }` turns them into plain objects
  for `deepEqual`.

## Limits

- A real Rex may be in use where you work. Don't write to `~/.config/rex` or
  `~/.local/state/rex`, and run the real `rex` only for help, version or schema
  output. Test against fixtures and a stand-in `rex` on PATH; never start a Rex server
  or guest app. Label fixture evidence as such.
- No push, publish or global installs. On GitHub, touch only issues, their comments and labels
  in `TxHawks/sesessionist.rex`.
- Put downloads in a new `mktemp -d /tmp/…` directory and treat them as data.
- Commit only when the coordinator asks.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `TxHawks/sesessionist.rex`, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.

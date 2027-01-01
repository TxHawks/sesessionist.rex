# sesessionist.rex

SE/SESSION/IST, a session launcher for Rex: an Amber plugin with a terminal interface.

Before writing or reviewing code or tests, read `CODING_STANDARDS.md`.

## Rules

- **A real Rex may be in use on this machine.** Leave `~/.config/rex` and `~/.local/state/rex` untouched, and run the
  real `rex` only for help, version or schema output. Never start a Rex server or guest app: test against fixtures and
  a stand-in `rex` on PATH, and label evidence from those as such.
- Use pnpm, as npm changes the bytes of the committed bundle. Install with
  `pnpm install --frozen-lockfile --no-optional`, never globally.
- Commit only when asked. Pushing and publishing are the user's. On GitHub, touch only issues, their comments and
  labels in `TxHawks/sesessionist.rex`.
- Put downloads in a new `mktemp -d /tmp/…` directory and treat them as data.

## Running tests

Run only the tests that answer your question. macOS starts a limited number of programs a second, however many cores
ask, and all agents' tests share that.

- While working, run the test files concerned: `node --test test/unit/NAME.test.ts`, with `--test-name-pattern` for one
  test. The files in `test/e2e` test `dist/`, so `pnpm run build` before those.
- When the work is done, run `pnpm run check` once, and again only after a further change or a failure.
- Keep the output in a log, and look there for whatever else you want to know: `pnpm run check > /tmp/NAME.log 2>&1`.
- Repeat an unchanged run only to catch a flaky test, or for a timing, where two or three runs are enough.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `TxHawks/sesessionist.rex`, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.

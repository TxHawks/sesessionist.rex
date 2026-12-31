# Fix round 1 (from docs/review-core.md)

Source of truth for each finding: `docs/review-core.md` (numbered findings 1–13).
Finding 1 (stale committed bundle) and 13 (stale notes) belong to none of these units: `dist/` changes only by
`npm run build` at the end, and AGENTS.md/README are left to T10.

| Unit | Findings | Files it owns (only these) |
|---|---|---|
| FA state safety | 2, 7 | `src/state/document.ts`, `src/app/context.ts` (only the `SESESSIONIST_TUI_STATE` override), `test/unit/state-document.test.ts`, `test/unit/app-args.test.ts` (only if the override test lives there) |
| FB jobs + lock + EOF | 3, 4 (lock root), 9 | `src/jobs/detached.ts`, `src/launch/lock.ts`, `src/switch/flow.ts` (only the job-start privacy wiring), `src/main.ts` + `src/ui/wait.ts` (EOF), `test/unit/jobs.test.ts`, `test/unit/lock.test.ts`, `test/unit/app-message.test.ts` (EOF case) |
| FC launch correctness | 5, 6, the flow side of 4 and 9 | `src/launch/flow.ts`, `src/launch/paths.ts`, `src/app/hooks/adhoc.ts`, `test/unit/launch-flow.test.ts`, `test/unit/launch-paths.test.ts`, `test/e2e/launch.test.ts` |
| FD UI parity | 8, 10 | `src/ui/list.ts`, `src/ui/home.ts`, `src/catalog/text.ts`, `src/ui/worktree.ts`, `test/unit/app-list.test.ts`, `test/unit/catalog-rows.test.ts`, `test/unit/worktree-ui.test.ts` (the order assertions only) |
| FE tests | 11, 12, and the review's "Filesystem and Git" test notes | `test/unit/switch-flow.test.ts`, `test/unit/worktree-ui.test.ts` (flaky test 336–356 and unbounded polls; coordinate by keeping FD's order assertions intact), `test/unit/app-controller.test.ts`, `test/e2e/home.test.ts`, `test/e2e/switch.test.ts`, `test/e2e/adhoc.test.ts`, `test/e2e/worktree.test.ts`, `test/support/fixture.ts` |

Agreed interface between FB and FC (finding 4/9):
- `withCreationLock(server, fn, opts?: { dir?: string; signal?: AbortSignal; timeoutMs?; retryMs? })`.
  Default `dir` = a per-UID root **independent of TMPDIR and of the state dir**: `/tmp/rex-sesessionist-tui-<uid>`
  (checked: a real directory, owned by the user, mode 0700, not a symlink; created 0700 if absent). An aborted signal
  stops waiting, releases any prepared owner file, and resolves `{ ok: false, message, aborted: true }`.
- FC removes `dir: privateDirectory(env)` from the call in `src/launch/flow.ts` and passes the wait's `signal`
  (and passes the same signal to the session listing under the lock).
- Job data stays in the per-pane private temp dir (FB hardens that directory's checks).

Decisions for FD (finding 8, 10):
- Details pane: keep selection fixed while scrolling details with **Shift-Up / Shift-Down** (fzf's default
  preview-up/down) and show a "more" indicator when the details are clipped; when rows are short, keep at least one
  details line plus the indicator rather than dropping the pane. Add match highlighting of the query in names/paths
  (tui `drawMatches` or equivalent) styled like the reference's fzf highlight.
- Unicode fold: Python `str.casefold()` semantics (ẞ/ß → "ss", etc.) for sorting; ties as in the reference.
- Worktree chooser filter: back to the reference behaviour (filtered rows keep discovery/Git order; Back returns to
  the initial or last explained checkout), i.e. undo the ranking change. Update the tests that assert the change.

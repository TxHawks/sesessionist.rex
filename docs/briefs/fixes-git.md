# Fix round 2 (from docs/review-git.md, plus leftovers of round 1)

Source of truth: `docs/review-git.md` (findings 1–10) and what round 1 left open (the last sections of
`docs/progress/FD.md` and `docs/progress/FE.md`). Start from HEAD (fix round 1 is committed in 8921257).

Decisions:
- **Finding 2 (bare-container marker naming an external bare repository): NOT fixed.** The reference accepts the same
  layout and acting on the repository a `.git` pointer names is what Git does; changing it would break supported external
  registered layouts. Recorded as an inherited behaviour in the final report. Nobody changes discover.ts for this.
- Findings 4 and 5 (moving refs on the clone path; registration not bound to the reservation) are stricter than the
  reference. FG2 does them **if feasible**, starting with 4 (use the revalidated OID; claim a
  remote-only branch at that OID with expected absence; hold the verified local ref through population). If 5 isn't
  feasible, document the remaining race precisely in the file header and in the report.

| Unit | Findings | Files it owns (only these) |
|---|---|---|
| FG1 clone safety | 1, the clone half of 3 | `src/clone/repository.ts`, `test/unit/clone-repository.test.ts` |
| FG2 refs, hooks, cancellation | the fetch/ref half of 3, 4, 5 (best effort), 6 | `src/git/run.ts`, `src/git/branches.ts`, `src/git/worktree-create.ts`, `src/git/origin.ts`, `test/unit/git-run.test.ts`, `test/unit/git-branches.test.ts`, `test/unit/worktree-create.test.ts`, `test/unit/git-origin.test.ts` |
| FG3 startup | 7, 8, 10, and the review's note on `u/startup-session:96–102,153–160` | `src/startup/*.ts`, `bin/sesessionist-tui-startup`, `test/unit/startup-*.test.ts`, `test/unit/receipt.test.ts`, `test/e2e/startup.test.ts` |
| FG4 UI + leftovers | 9 (keep listing order among filtered branch rows, as the reference; announcements as the reference), match highlighting in the zoxide/preset/branch/clone lists (reuse FD's match-positions function from `src/catalog/rank.ts`, don't change it), the B37 empty-bare-source identity timing (round 1 core review finding 10 sub-item; identity captured when the listing is classified, re-verified on launch), bare `Dismiss [esc]` waits at `test/e2e/launch.test.ts:253`, `test/unit/branches-ui.test.ts:435`, `test/unit/clone-ui.test.ts:525`, and `test/e2e/branches.test.ts` running `/usr/bin/git` with the inherited cwd (use the fixture's git helper) | `src/ui/branches.ts`, `src/ui/clone.ts`, `src/ui/adhoc.ts`, `src/worktrees/choices.ts`, `src/worktrees/discover.ts` (only for B37 timing), `src/app/hooks/worktree.ts`, `test/unit/branches-ui.test.ts`, `test/unit/clone-ui.test.ts`, `test/unit/adhoc-ui.test.ts`, `test/unit/worktrees-choices.test.ts`, `test/unit/worktrees-discover.test.ts`, `test/unit/worktree-ui.test.ts`, `test/e2e/branches.test.ts`, `test/e2e/launch.test.ts` |

All: scratch Git with local remotes only, never the network or the user's credentials/config; the stand-in `rex`;
`npm run typecheck`, `npm run build`, the unit's tests and `npm test` at the end. Note any test that fails intermittently.

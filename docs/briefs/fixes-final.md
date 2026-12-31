# Fix round 3 (final review)

Source of truth: `docs/review-final.md` ("Finding-by-finding verification", "Release gates and next verification",
"README and evidence boundary") and the triage in `docs/review-final-triage.md`. Progress notes are in
`docs/progress/<ID>.md`.

Use bounded waits, never sleeps as synchronisation. Run each unit's own test files at least twice, then `npm test` once
(and the e2e files it touched). `dist/` is rebuilt at integration.

## Rule for edge cases that can't be closed cheaply
Prefer the safe failure: refuse, or leave files behind and say so (in the UI or message, and in the progress note). Then document
the exact remaining limit in the file header and in the progress note under the heading "README Known limits text"; it goes
into README.md at integration. No long redesigns.

## Units and their files

| ID | Findings | Files |
|---|---|---|
| FS state | Core #2 and Core #7 | `src/state/document.ts`, `src/app/context.ts`, `src/app/args.ts`, `test/unit/state-document.test.ts`, `test/unit/app-args.test.ts`; new `src/state/held.ts` if useful |
| FJ jobs | Core #3 | `src/jobs/detached.ts`, `src/jobs/registry.ts`, `src/launch/job.ts`, `src/switch/job.ts`, `src/launch/flow.ts` and `src/switch/flow.ts` (only how an unconfirmed job result is reported), `test/unit/jobs.test.ts`, `test/unit/switch-job.test.ts`, and the job-result parts of `test/unit/launch-flow.test.ts` / `switch-flow.test.ts` |
| FK clone | Git #1 | `src/clone/repository.ts`, `src/ui/clone.ts` (only for naming leftovers), `test/unit/clone-repository.test.ts`, `test/unit/clone-ui.test.ts` |
| FT tests | promote the review-only PTY checks; git-fixture containment | `test/support/git-fixture.ts`, `test/support/fixture.ts` (helpers only), new `test/e2e/regressions.test.ts` |
| FR readme | 10 README corrections plus Known limits that are already decided | `README.md` only |

## FS: state (Core #2, Core #7)
1. **Remove the `SESESSIONIST_TUI_STATE` override completely** (it was only ever for tests, and e2e
   already uses a scratch `XDG_STATE_HOME`). Update `src/app/context.ts`, the help text in `src/app/args.ts`, and the
   tests in `test/unit/app-args.test.ts`. Unit tests that need a state location use a scratch HOME/XDG_STATE_HOME or call
   the document API with a scratch path directly. The README row is removed by FR.
2. **Pin the state directory.** After `locate` has validated the directory (the existing checks stay), open it and hold it.
   Do every backup, marker, pending/temp file, link, rename, unlink and directory fsync relative to the held directory: on
   macOS `/.vol/<dev>/<ino>/<name>`; on Linux `/proc/self/fd/<fd>/<name>`. See `src/git/worktree-create.ts:90–110` and
   `src/clone/repository.ts:220–290` for the existing pattern. If no held path can be used (unreachable `/.vol`, no
   `/proc`), **refuse to write** with a clear save warning rather than falling back to pathnames. Reads may still use the
   path, but check identity. The legacy file must never be written; deliberately moved XDG ancestors must still work.
   Add a deterministic boundary test: change (rename away and replace) the directory after validation but before the
   write, via an injected hook. Then check that the bytes, mtimes and entries of both trees are unchanged, apart from the
   new history in the held (original) directory.
3. **Core #7 import finalisation.** A failed directory sync, or a failure to remove the pending temp after the first
   publication, must not be reported as plain success. Report it through the existing save-warning path, with a message
   that says the history was saved but finishing the one-time import couldn't be confirmed. Retry or repair it on the next
   open/save so that the old store is never imported again once the marker exists. Commit the reviewer's exact sequence as a
   test: valid old entry → first Clear → inject EIO on the second directory fsync → delete only the new `mru.json` →
   reopen **without** another save → no re-import. Also test a completion/unlink failure. The old store stays read-only
   (bytes, mtime, listing) in every test.
Keep `saveOp`/`readState` signatures compatible for callers (jobs pass `importFrom`).

## FJ: jobs (Core #3)
Review gate 2: pin the created job directory and use that one verified capability for everything after creation. That
covers writing the payload, the job process writing `result.json`, the launcher reading it, cleanup after a failed start
(currently `rmSync` by path at `src/jobs/detached.ts:72–78`), and the abandoned/cleanup handshake. Use a held path
(`/.vol/<dev>/<ino>` on macOS, `/proc/<pid>/fd/<fd>` on Linux; the job process can open its own handle after checking the
recorded identity), or check the identity immediately before each step and refuse on mismatch. On identity loss the launcher
reports "unconfirmed" (the request may or may not have happened). It never adopts a result from a replacement and never
recursively deletes a replacement. Extend `test/unit/jobs.test.ts:146,212`: a replacement keeps **all** its foreign entries
(including a late `result.json` written there by nobody but the test), and it can't satisfy the wait. Keep the existing
behaviour: closing the pane doesn't cancel the job, and whoever comes last cleans up.

## FK: clone (Git #1)
Review gate 3. Right after `mkdtemp` and the first open: refuse unless the opened directory is empty, owned by our uid and
mode 0700. Only then grant recursive cleanup authority, and only for content under the held handle. If ownership can't be
established (check fails, or no held path), don't clean up recursively: leave the stage behind and name it in the UI
message ("left … at PATH"). Add a test that exercises the seam between creation and the first handle with an inert fixture
(e.g. an injected hook that swaps in a non-empty directory). Assert that no pre-existing content is removed or published,
and that the UI names the leftover. Document the residual microsecond window (a same-user swap with another empty 0700
directory) and Git's own absolute-path writes during a transfer in the header and in the progress note.

## FT: tests
1. `test/support/git-fixture.ts:131–141`: `resolve(root, ...parts)` must reject paths that escape the scratch root
   (`..`, absolute parts, symlinked parents if checked cheaply). Add a unit test (new
   `test/unit/git-fixture.test.ts`). Run all tests that use the fixture.
2. Promote the review's three review-only checks (`docs/review-final.md` line 25, "Additional, review-only checks") to
   `test/e2e/regressions.test.ts`:
   (1) Create a project through the bundled picker opened for the starter (Startup), force a save warning, dismiss it.
       Check exit 0, the real sender's socket receipt, and that only the modeled host is retired.
   (2) In a scratch bare container: named branch → Retry → Continue offline. Check the cached commit shown, the
       resulting checkout's OID, `@{upstream}` = `refs/remotes/origin/topic`, and the selected session.
   (3) Esc-dismissed create with a held create reply: no history publication before the reply, exactly one after it, the
       returned ID recorded, and no handoff. Count publications by observing the file system (inode/mtime of `mru.json`,
       or the fixture's existing publication counter), **not** by intercepting calls: FS is changing how the state
       module writes (relative to a held directory).
   Tests must run against the bundle through the normal e2e harness (`test:e2e` builds first) and must be able to fail.

## FR: README (README.md only)
Apply the ten corrections in `docs/review-final-triage.md` ("README corrections"). Remove the `SESESSIONIST_TUI_STATE`
row (the override is being removed). In "Known limits", add what is already decided: Git #2 (an external bare admin
directory named by a `.git` pointer is trusted, as in the reference launcher); Git #5 option B (a millisecond window in which
Git's registration can land at a replaced empty directory: the operation is refused, nothing is filled or launched, but a
stray `.git` pointer and registry entry may remain); Git's own cleanup after a failed `worktree add`/clone acts by path;
during a clone transfer Git writes through absolute paths. The state, job and clone-stage acquisition limits follow
at integration, from the notes of FS, FJ and FK. Also re-check that README "What has been tested" says the native
checks ran on commit 507a2b0, before fix rounds 1–3, and that everything since is fixture-verified only. Check every
claim you touch against the source.

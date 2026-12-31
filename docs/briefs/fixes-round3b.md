# Fix round 3b: problems found by the round-3 verification (docs/review-round3.md)

Source of truth: `docs/review-round3.md`, and the sections of `docs/briefs/fixes-final.md` on the same areas. Use bounded
waits, never sleeps as synchronisation.

**This is the last fix round.** Where an edge case can't be closed without disproportionate work, choose the safe failure
(refuse, or leave files behind and say so in the message) and write the exact remaining limit in the file header and in
the progress note under "README Known limits text". Only FZ edits README.md.

## FY (src): files `src/state/document.ts`, `src/state/held.ts`, `src/jobs/detached.ts`, `test/unit/state-document.test.ts`, `test/unit/jobs.test.ts`; plus `src/launch/flow.ts`/`src/switch/flow.ts` only if a leftover warning must be shown
1. **Core #2 blocker:** after either way of getting the final history directory (existing, or newly created), require a
   pinned capability for the final directory itself before any write. If it isn't pinned, refuse to save (clear message;
   a newly created empty directory may stay and is named). Bind the pre-open observation: compare the `lstat` identity
   (dev/ino) recorded during validation with `fstat` of the opened directory, and do the same for the nearest existing
   ancestor when the directory is created. On a mismatch, refuse. Tests: the mixed case (parent pinnable, final directory
   not) must refuse with nothing published by name. A metadata-only swap between `lstat` and open must refuse.
2. **Core #7 minor:** in the import-finalisation path, an `EINVAL`/`ENOTSUP` from a directory sync is not a confirmation:
   report it with the existing "saved, but finishing the one-time import couldn't be confirmed" notice (`otherNotice`).
   Elsewhere, ordinary saves may keep ignoring an unsupported directory sync; note that in the header. Confirm the final
   transition (pending-file unlink and marker rename) with a directory sync after it, and report it as unconfirmed if that
   sync fails. Tests for both.
3. **Core #3 minor:** a failed cleanup of a finished job's files must not be silent. Keep the confirmed result and add a
   separate leftover warning naming the job directory when the pane still exists. Use the cheapest honest path: the wait
   result can carry it and the flows append it to what they show. If showing it would need large flow changes, record it
   in the job's stderr file and document that instead. On Linux the last `rmdir` goes by pathname. Document that an
   *empty* replacement can be removed there, and that without a held path the check/use gap applies to individual named
   files. The README text goes in the progress note.
Run its test files at least twice, `npm run typecheck`, `npm test` once.

## FZ (tests + README): files `test/e2e/regressions.test.ts`, `test/support/git-fixture.ts`, `test/unit/git-fixture.test.ts`, `README.md`
1. **Startup regression test synchronisation (major):** `test/e2e/regressions.test.ts:62–65` asserts on the call log as soon as
   the host disappears, but the stand-in rex appends the answered-call record afterwards
   (`test/fixtures/bin/rex:102–108,313–318,363–365`). Wait (bounded) for the destroy record or the completed starter, then
   assert both the exact destroy list and the remaining IDs. Don't just raise a timeout. Run the file 5 times.
2. **git-fixture containment (major):** the dangling-target fallback normalises a raw link target's `..` before resolving the
   intervening links, so the check can be about a different target from the kernel's. Fail closed: refuse dangling targets
   whose resolution is ambiguous, and refuse lookup errors (or resolve components in file-system order). Cover the mixed
   case from the review in `test/unit/git-fixture.test.ts`. Run every unit test that uses the fixture.
3. **README (minors and nits from the review's README audit table):**
   - keys in the list/field table apply where that control exists; confirmations have no filter
   - Ctrl-C during Git work may keep a panel open if cleanup failed
   - without a held path, a moved clone stage's location is only its last known name: say to check ownership before
     deleting
   - last-writer-wins applies when existing history is replaced; competing first saves can be refused
   - import needs both the new history and the marker to be absent, and a pending first snapshot may be used instead
   - Startup: "Esc keeps it" applies to leaving before a handoff; after an accepted handoff, dismissing a retained warning
     can still retire the host (successful launcher exit plus matching receipt); cross-reference the no-usable-shell case
   - for an external bare repository, separate admin/registration from checkout files, and say to check the actual
     checkout before recommending `git worktree remove --force`
   - stage checks test the ownership and mode the file system reports (including inherited setgid), not whether the disk
     really implements Unix ownership.
   The wording of the state and job limits comes from FY. Check each sentence against the code.

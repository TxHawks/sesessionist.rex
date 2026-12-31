# Triage of the final verification review

Review: `docs/review-final.md` (commit 0daf54e). Its verdict was **"Hold the release"**. Both full test runs were green:
741/741 unit, 64 Lua cases, 108/108 e2e, run twice with no flakes, and `check:bundle` passed from a real `npm ci` copy. The
committed bundle switches and launches without being rebuilt. Of the earlier findings, 17 are resolved and 4 are documented as
decided; 4 remain open.

Each item below lists the reviewer's severity, then the triage (**FIX** before calling the build done / **DOC**
document it as a residual limit / **LATER** optional), and why.

## Open findings

| # | Reviewer severity | What remains | Triage |
|---|---|---|---|
| Core #2: state writes bound to pathnames | blocker, judged against the *stated* containment guarantee | Fixed: static symlinks and legacy-file aliases are refused. Remaining: between the final path check and the write, a concurrently replaced parent directory isn't pinned. Also, a `SESESSIONIST_TUI_STATE` override can name a non-legacy history file outside the default directory. | **FIX, small**: make the override test-only (e.g. honoured only with an explicit test root), and pin the state directory for backup/marker/temp/rename where the platform allows (macOS `/.vol/DEV/INO`, as `worktree-create.ts` already does). Otherwise refuse, or **DOC** the millisecond window precisely. The reference had no containment at all (in-place writes through symlinks). Q3 ("only read the old file") holds in every non-adversarial case. |
| Core #3: job directory replaced during a job | major (same-user replacement during a job) | Cleanup after a start error still `rm -r`s by path, and the result is read and published before ownership is checked. A replacement can supply a result. | **FIX, small**: use the recorded identity for start-error cleanup and before reading or publishing results; report "unconfirmed" when the identity is lost; extend `u/jobs:146,212`. |
| Core #7: import finalisation error reported as success | minor (violates the documented one-time import contract) | If the second directory fsync fails, `saveOp` still reports ok. Deleting only the new history and reopening without another save then imports the old entries again. | **FIX, small**: report the uncertain finalisation, retry or repair it durably, and commit the reviewer's exact fault sequence as a test. |
| Git #1: initial clone stage acquisition | blocker, judged against the "no foreign recursive deletion" guarantee | Held handles protect the stage once they exist. The first identity comes from opening the name `mkdtemp` returned, a microsecond same-user window. Git can also write through its absolute admin path during a transfer. | **DOC + small FIX**: after `mkdtemp`, refuse unless the directory is empty, ours and mode 0700. If ownership can't be shown, prefer reporting a leftover over recursive cleanup. Document the residual window and Git's own absolute-path writes as known limits. A private staging parent is **LATER**. |
| Git #2: external bare `.git` pointer | — | Inherited behaviour, decided. | **DOC** (already in README:436). |
| Git #5: registration not bound to the reservation (option B) | — | Decided (option B). | **DOC**: add the possible registry/pointer residue and Git's own failure cleanup to README "Known limits". |

## README corrections (all FIX; documentation only)

1. `README.md:63`: comment out `runtime = "/abs/path/to/node"` in the example (left literal, it disables every fallback).
2. `:87`: say to reload Rex after adding a spec unless the running configuration already has it (not only when Amber is new).
3. `:256`: Ctrl-U deletes to the cursor (it clears the whole field only at the end of the line).
4. Separate list keys from the special wait and error screens' keys (`:197–205,320–330`).
5. `:313–319,354–357`: drop "nothing is ever overwritten" and "never imported again", and describe the real cases (uncertain completion/cleanup; D2 atomic publication, not merging of concurrent saves).
6. Known limits: option B residue, Git's own failure cleanup, the clone stage-write limitation, and the state and job windows if they stay.
7. `:27`: the cached fallback is for Git versions without `fetch --porcelain`, not for Git too old to list worktrees.
8. `:283`: "Open this directory directly" opens the selected **source**, which may be the container rather than `.bare`.
9. `:364–365,380–383`: Startup doesn't "always end as your login shell" (not when the host is retired or no candidate works). Describe retirement by its real checks (quiet, size, scrollback), not "nothing has changed".
10. `:185–191,438–445`: state that invalid-definitions behaviour after a *real* reload is unverified natively (only the Lua stub proves register-then-raise).

## Test suggestions (LATER)

- Add the review's three review-only PTY checks to the regular suite: the startup-picker project launch with save-warning
  retirement, Retry → Continue offline end to end, and the publication count after an Esc-dismissed create.
- `test/support/git-fixture.ts:131–141`: reject paths that escape `root` in `resolve(root, ...parts)`.

## Evidence boundary (for the final report)

- Native checks (runs 1 and 2) ran on **507a2b0**, before fix rounds 1 and 2. Everything after that commit has fixture evidence
  only.
- Never verified: real app switching, visual layout, colours and key delivery in an attached app, Startup with an app (offering
  the launcher and retiring the host), invalid-definitions behaviour after a real reload, and installing from GitHub
  (nothing was published yet).

// The branch list of a clone in the launcher, as a round of Clone repo has it.
// Covers B30-B32 for origin's branches: tracking, the recheck of origin's address, a cancel, and the notes after a refresh.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"
import { test } from "node:test"
import type { AppApi } from "../../src/app/api.ts"
import { listClonedBranches } from "../../src/git/origin.ts"
import { Refusal } from "../../src/git/run.ts"
import { createBranchList, gitWork, takeBranch } from "../../src/ui/branches.ts"
import type { TakenBranch } from "../../src/ui/branches.ts"
import { sessionRoots } from "../../src/worktrees/choices.ts"
import { isRunning, waitFor as until } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"
import { CHECKOUT, enterOf, railOf } from "../support/screen.ts"
import { ADDRESS, LIST, directory, fixture } from "../support/branch-screens.ts"

const ID = "acme/widget"

/** One round of Clone repo's branch step, on a container cloned from acme/widget. */
function cloned(t: Cleanup) {
  const at = fixture(t)
  const source = at.scratch.path("widget")
  const bare = at.scratch.clonedContainer("widget", ADDRESS)
  const flow = async (app: AppApi): Promise<TakenBranch> => {
    const listing = await gitWork(app, "Fetching…", (signal) =>
      listClonedBranches(source, ID, { baseName: "widget", roots: sessionRoots(app.snapshot.associations, app.snapshot.running), signal }))
    if (listing instanceof Refusal) return app.fail([listing.message])
    const repository = { scope: "clone", listing, source, baseName: "widget", presetId: "dev", repository: ID } as const
    const row = await app.show(createBranchList(app, repository))
    return typeof row === "string" ? row : takeBranch(app, repository, row)
  }
  return { ...at, source, bare, git: (...args: string[]) => at.scratch.git("-C", bare, ...args).trim(),
    open: (options: { running?: Record<string, string> } = {}) => at.open({ from: source, flow, ...options }) }
}

test("in a clone, a branch only origin has becomes a tracking branch, in another directory if its own is taken", async (t) => {
  const { source, git, publish, open, assertCheckout } = cloned(t)
  const fresh = publish("feature/login")
  mkdirSync(join(source, "feature-login"))
  const { app, waitFor, rows, enter, launched } = await open()
  await waitFor(LIST)
  assert.deepEqual(railOf(app), ["New clone", "✓ Folder", `…/${basename(source)}`, "✓ Layout", "dev", "✓ Name", "widget", "● Worktree", "main"])
  assert.match(app.screen().join("\n"), / Clone {5}github\.com\/acme\/widget$/m)
  assert.deepEqual(rows().map((row) => row.split(" | ")[0]), [`${CHECKOUT} main`, `${CHECKOUT} feature/login`], "no names to enter")
  app.type("zzz")
  assert.match(app.screen().join("\n"), / No matches$/m)
  app.press("enter")
  assert.deepEqual([rows(), enterOf(app)], [[], undefined], "Enter without a match chooses nothing")
  await enter("feature/login", directory("feature-login"))
  assert.equal(git("branch", "--list", "feature/login"), "")
  app.press("ctrl+u")
  app.type("login checkout")
  app.press("enter")
  const snapshot = await launched(join(source, "login checkout"), source)
  assert.equal(snapshot.cloneRepository, ID)
  assertCheckout(join(source, "login checkout"), "feature/login", fresh)
  assert.equal(git("for-each-ref", "--format=%(upstream)", "refs/heads/feature/login"), "refs/remotes/origin/feature/login")
})

test("in a clone, a local branch keeps its tip, and one that changed kind since the listing is refused", async (t) => {
  const { source, git, main, publish, open, assertCheckout } = cloned(t)
  publish("review")
  const stale = await open()
  await stale.waitFor(LIST)
  git("branch", "--no-track", "review", main) // was origin's only
  await stale.enter("review", "Branch changed since selection: review is now local")
  stale.app.press("escape")
  assert.equal(await stale.exit, 1)
  const { app, waitFor, details, launched } = await open()
  await waitFor(LIST)
  app.type("review")
  assert.equal(details().Branch, "review  Local tip differs from origin/review; keeping local branch as-is")
  app.press("enter")
  await launched(join(source, "review"), source)
  assertCheckout(join(source, "review"), "review", main)
})

test("in a clone, a switch checks origin's address again", async (t) => {
  const { source, git, open } = cloned(t)
  const main = join(source, "main")
  git("worktree", "add", "-q", main, "main")
  const { app, waitFor, doesOnEnter, switched } = await open({ running: { "session:1": main } })
  await waitFor(LIST)
  assert.equal(doesOnEnter(), "Switch to named 1")
  app.press("enter")
  const verify = await switched("session:1")
  await verify(new AbortController().signal)
  git("config", "remote.origin.url", "git@github.com:other/widget.git")
  await assert.rejects(verify(new AbortController().signal), { name: "Refusal", message: /other\/widget/ })
})

test("in a clone, Ctrl-C during the creation stops Git too", async (t) => {
  const { scratch, source, git, open } = cloned(t)
  scratch.interceptGit(`case " $* " in *' worktree add '*) echo $$ >"$TMPDIR/adding"; exec sleep 60 ;; esac\nexec "$real_git" "$@"`)
  const { waitFor, enter, cancelled } = await open()
  await waitFor(LIST)
  await enter("main", "Preparing worktree for main…")
  const adding = await until("Git", () => existsSync(scratch.path("adding")) && Number(readFileSync(scratch.path("adding"), "utf8")))
  await cancelled()
  assert.equal(isRunning(adding), false)
  assert.equal(existsSync(join(source, "main")), false)
  assert.equal(git("worktree", "list", "--porcelain").match(/^worktree /gm)?.length, 1)
})

test("in a clone, a failed refresh and an unusual fetch mapping are pointed out", async (t) => {
  const { source, git, publish, origin, open } = cloned(t)
  publish("login")
  git("fetch", "-q", "origin")
  git("config", "--unset", "remote.origin.fetch")
  origin.mode("fail")
  mkdirSync(join(source, "login"))
  const { app, screen, waitFor, details, cancelled } = await open()
  await waitFor(LIST)
  const lines = screen().split("\n").map((line) => line.slice(28).trim())
  assert.ok(lines.some((line) => /^Fetch from origin failed: fixture authentication refused/.test(line)), screen())
  assert.match(lines.join(" "), /Showing local branches and last known \(cached\) origin refs\./)
  app.type("login")
  assert.match(details().Branch!, /^login {2}Last known \(cached\) origin\/login · Create local tracking branch/)
  assert.match(details().Branch!, /does not map this branch to its origin ref, so plain Git @\{upstream\} may not resolve\.$/)
  app.press("enter")
  await waitFor(directory("login"))
  assert.match(details().Branch!, /does not map this branch to its origin ref, so plain Git @\{upstream\} may not resolve\.$/)
  await cancelled()
})

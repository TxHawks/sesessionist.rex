// Checkout creation (src/git/worktree-create.ts) against scratch repositories.
// Covers B39 (creation at the local tip, the source's component kept, no remote contact), B31 (name conflicts are
// editable, a missing component goes back to the chooser) and B37's recheck of a branch choice. Hooks and filters are in
// worktree-create-hooks.test.ts, races in worktree-create-races.test.ts, a clone's branches in
// worktree-create-clone.test.ts. The session and screen parts belong to the launch flow and the branch screens.
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import { ChildNameConflict, PreflightRefused, listLocalBranches } from "../../src/git/branches.ts"
import { createLocalCheckout, verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import { refusal } from "../support/refusal.ts"
import { BRANCH, atlas, identityOf, create, final } from "../support/checkouts.ts"

// --- Creation at the local tip (B39) ---

test("the first checkout goes into the container, on the branch at its local tip, without contacting origin", async (t) => {
  const { scratch, tip, bare, source, checkout, origin, registry, git } = atlas(t)
  git("config", "remote.origin.promisor", "true")
  const identity = await identityOf(bare)
  const prepared = await createLocalCheckout(bare, identity, BRANCH, "fix-picker")
  assert.deepEqual([prepared.destination.path, prepared.destination.target], [checkout, checkout])
  assert.deepEqual(prepared.snapshot, { path: checkout, target: checkout, identity: prepared.destination.identity,
    branch: BRANCH, localRepository: identity })
  assert.equal(scratch.git("-C", checkout, "symbolic-ref", "HEAD").trim(), `refs/heads/${BRANCH}`)
  assert.equal(scratch.git("-C", checkout, "rev-parse", "HEAD").trim(), tip)
  assert.equal(scratch.git("-C", checkout, "status", "--porcelain"), "")
  assert.equal(readFileSync(join(checkout, "apps/cli/main"), "utf8"), "tracked")
  assert.match(registry(), new RegExp(`^worktree ${checkout}$`, "m"))
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git", "fix-picker"])
  assert.deepEqual(origin.contacts(), [])
  git("update-ref", `refs/heads/${BRANCH}`, tip)   // its lock was released
})

test("a source inside a checkout keeps its component, and an occupied directory needs another name", async (t) => {
  const { scratch, tip, source, working, git } = atlas(t)
  const owner = working()
  const component = join(owner, "apps/cli")
  writeFileSync(join(component, "main"), "unfinished work")
  mkdirSync(join(source, "fix-picker"))
  const before = git("for-each-ref")
  await assert.rejects(create(component), refusal(ChildNameConflict, `Path already exists: ${join(source, "fix-picker")}`))
  await assert.rejects(create(component, "a/b"), refusal(ChildNameConflict, /not a path/))

  const { destination } = await create(component, "review")
  const checkout = join(source, "review")
  assert.deepEqual([destination.path, destination.target, destination.relative], [checkout, join(checkout, "apps/cli"), "apps/cli"])
  assert.equal(scratch.git("-C", checkout, "rev-parse", "HEAD").trim(), tip)
  assert.equal(scratch.git("-C", checkout, "branch", "--show-current").trim(), BRANCH)
  assert.equal(readFileSync(join(component, "main"), "utf8"), "unfinished work")
  assert.equal(scratch.git("-C", owner, "branch", "--show-current").trim(), "working")
  assert.deepEqual(readdirSync(join(source, "fix-picker")), [])
  assert.equal(git("for-each-ref"), before)
})

test("a checkout root as the source adds nothing to the new checkout's path", async (t) => {
  const { scratch, seed, bare, source, working, checkout } = atlas(t)
  const owner = working()
  assert.equal((await create(owner)).destination.target, checkout)
  // It needs no tracked directory either.
  scratch.git("-C", seed, "rm", "-q", "-r", "apps")
  scratch.git("-C", seed, "commit", "-q", "-m", "flat")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/flat")
  const flat = await createLocalCheckout(owner, await identityOf(owner), "flat", "flat")
  assert.equal(flat.destination.target, join(source, "flat"))
})

test("a component missing from the branch's commit is refused before anything is created", async (t) => {
  const { source, working, registry, git } = atlas(t)
  const owner = working()
  const before = [registry(), git("for-each-ref")]
  for (const component of ["apps/tools", "readme-dir"]) {
    mkdirSync(join(owner, component))
    await assert.rejects(create(join(owner, component)), refusal(PreflightRefused,
      `${component} is not a directory in the starting commit for ${BRANCH}. No worktree created.`))
  }
  // A file of that name is no component either.
  rmSync(join(owner, "readme"))
  mkdirSync(join(owner, "readme"))
  await assert.rejects(create(join(owner, "readme")), refusal(PreflightRefused, /^readme is not a directory/))
  assert.deepEqual([registry(), git("for-each-ref")], before)
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
})

test("a component is matched literally, not as a pathspec", async (t) => {
  const { working } = atlas(t)
  const component = join(working(), ":/apps")   // as a pathspec: apps, from the top
  mkdirSync(component, { recursive: true })
  await assert.rejects(create(component), refusal(PreflightRefused, /^:\/apps is not a directory/))
})

test("only the listed repository and a branch that still offers creation are used", async (t) => {
  const { scratch, bare, source, checkout, git } = atlas(t)
  const identity = await identityOf(source)
  scratch.git("clone", "-q", "--bare", bare, scratch.path("other.git"))
  writeFileSync(join(source, ".git"), `gitdir: ${scratch.path("other.git")}\n`)
  await assert.rejects(createLocalCheckout(source, identity, BRANCH, "fix-picker"),
    final(`Repository changed since branch selection: ${source}`))
  writeFileSync(join(source, ".git"), "gitdir: ./.bare\n")

  await assert.rejects(createLocalCheckout(source, identity, "gone", "gone"), final("Branch no longer exists: gone"))
  git("update-ref", "refs/remotes/origin/theirs", BRANCH)
  await assert.rejects(createLocalCheckout(source, identity, "theirs", "theirs"), final("Branch no longer exists: theirs"))
  git("worktree", "add", "-q", scratch.path("elsewhere"), BRANCH)
  await assert.rejects(createLocalCheckout(source, identity, BRANCH, "fix-picker"), final(/^Cannot create this checkout: /))
  assert.equal(existsSync(checkout), false)
})

test("in a standalone bare repository a name that Git reserves is refused, and another one works", async (t) => {
  const { scratch, bare } = atlas(t)
  const direct = scratch.path("direct.git")
  renameSync(bare, direct)
  scratch.git("-C", direct, "branch", "worktrees", BRANCH)
  const identity = await identityOf(direct)
  await assert.rejects(createLocalCheckout(direct, identity, "worktrees", "worktrees"),
    refusal(ChildNameConflict, "Directory name reserved for Git: worktrees"))
  const { destination } = await createLocalCheckout(direct, identity, "worktrees", "safe-child")
  assert.equal(destination.path, join(direct, "safe-child"))
  assert.equal(scratch.git("-C", destination.path, "branch", "--show-current").trim(), "worktrees")
})

// --- Rechecking a branch choice (B37) ---

test("a branch choice is refused once its directory, branch or repository isn't the offered one", async (t) => {
  const { scratch, bare, source, git } = atlas(t)
  const outside = scratch.path("review")
  git("worktree", "add", "-q", outside, BRANCH)
  const { rows } = await listLocalBranches(source, { baseName: "Desk", roots: new Map() })
  const snapshot = rows.find((row) => row.name === BRANCH)!.snapshot!
  assert.equal((await verifySelectedCheckout(source, snapshot)).target, outside)

  scratch.git("-C", outside, "switch", "-q", "-c", "another")
  await assert.rejects(verifySelectedCheckout(source, snapshot),
    refusal(Refusal, `Checkout is no longer on the selected branch ${BRANCH}: ${outside}`))
  const { localRepository: _, branch: __, ...plain } = snapshot
  assert.equal((await verifySelectedCheckout(source, plain)).path, outside, "the worktree chooser binds no branch")

  git("worktree", "move", outside, scratch.path("original"))
  git("worktree", "add", "-q", outside, BRANCH)
  await assert.rejects(verifySelectedCheckout(source, snapshot), refusal(Refusal, `Selected directory was replaced: ${outside}`))

  renameSync(bare, scratch.path("kept.git"))
  scratch.git("clone", "-q", "--bare", scratch.path("kept.git"), bare)
  await assert.rejects(verifySelectedCheckout(source, snapshot),
    refusal(Refusal, `Repository changed since branch selection: ${source}`))
})

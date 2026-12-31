// Checkout creation (src/git/worktree-create.ts) against scratch repositories, with faults injected at the Git
// boundary. Covers B39 (creation at the local tip, the source's component kept, no hooks, filters or remote
// contact), B41 (the branch lock and the directory reservation), B31 (name conflicts are editable, a missing
// component goes back to the chooser), B37's recheck of a branch choice, and B30–B33's cloned branches (tracking,
// the commit and the lock held from the listing to the launch, leftovers named). The session and screen parts belong to
// the launch flow and the branch screens.
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import { ChildNameConflict, PreflightRefused, listLocalBranches } from "../../src/git/branches.ts"
import {
  Reservation, createClonedCheckout, createLocalCheckout, verifySelectedCheckout, withReservedChild,
} from "../../src/git/worktree-create.ts"
import { ScratchGit, waitFor } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"

const ADDRESS = "git@github.com:acme/widget.git"
const BRANCH = "fix/picker"

/**
 * Bare container "atlas", whose only branch fix/picker has one commit with readme and apps/cli. Its origin
 * refuses, but logs, every contact. Intercepted Git finds the container at $TMPDIR/atlas.
 */
function atlas(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.install(t)
  const seed = scratch.init("seed")
  const tip = scratch.commit(seed, "local start", { readme: "local branch contents", "apps/cli/main": "tracked" })
  const bare = scratch.bareContainer("atlas")
  scratch.git("-C", seed, "push", "-q", bare, `HEAD:refs/heads/${BRANCH}`)
  const origin = scratch.hostedOrigin(seed, ADDRESS)
  origin.mode("fail")
  scratch.git("-C", bare, "config", "remote.origin.url", ADDRESS)
  const source = scratch.path("atlas")
  const git = (...args: string[]) => scratch.git("-C", bare, ...args).trim()
  return {
    scratch, seed, tip, bare, source, origin, git,
    checkout: join(source, "fix-picker"),
    registry: () => git("worktree", "list", "--porcelain"),
    /** A checkout outside the container, on new branch working at the same commit. */
    working: () => scratch.addCheckout(bare, "external checkout", "working", { start: tip }),
  }
}

async function identityOf(source: string): Promise<string> {
  return (await listLocalBranches(source, { baseName: "Desk", roots: new Map() })).identity
}

/** Create BRANCH's checkout from source, as the branch list's Create row or a directory edit does. */
async function create(source: string, child = "fix-picker", signal?: AbortSignal) {
  return createLocalCheckout(source, await identityOf(source), BRANCH, child, signal)
}

function refusal(type: typeof Refusal, message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof type, String(error))
    if (typeof message === "string") assert.equal(error.message, message)
    else assert.match(error.message, message)
    return true
  }
}

/** A failure that isn't one of the kinds that a screen offers to correct. */
function final(message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(!(error instanceof ChildNameConflict || error instanceof PreflightRefused), String(error))
    return refusal(Refusal, message)(error)
  }
}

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

// --- Hooks, filters and missing objects ---

test("no hook runs, whether it's a file or configured", async (t) => {
  const { scratch, bare, source, checkout, git } = atlas(t)
  const ran = scratch.path("ran")
  mkdirSync(ran)
  for (const hook of ["reference-transaction", "post-checkout", "post-index-change"]) {
    scratch.write(bare, { [`hooks/${hook}`]: `#!/bin/sh\ncat >/dev/null\ntouch "$TMPDIR/ran/${hook}"\n` })
    chmodSync(join(bare, "hooks", hook), 0o755)
  }
  git("config", "hook.notify.event", "post-index-change")
  git("config", "hook.notify.command", 'touch "$TMPDIR/ran/configured"')
  await create(source)
  assert.equal(existsSync(join(checkout, "readme")), true)
  assert.deepEqual(readdirSync(ran), [])
  git("branch", "control", BRANCH)
  assert.deepEqual(readdirSync(ran), ["reference-transaction"], "the hooks work")
})

for (const [kind, setting, attribute] of [["process", "filter.fixture=x.process", "fixture=x"],
                                          ["smudge", "filter.fixture.smudge", "fixture"]] as const) {
  test(`a configured ${kind} filter never runs: files that need it refuse, others don't mind`, async (t) => {
    const { scratch, bare, source, checkout, git } = atlas(t)
    git("config", setting, 'touch "$TMPDIR/contact"; cat')
    scratch.write(bare, { "info/attributes": `readme filter=${attribute}\n` })
    await assert.rejects(create(source, "filtered"), final(new RegExp(`filter[^]*Checkout worktree left at ${source}/filtered$`)))
    assert.equal(existsSync(join(source, "filtered/readme")), false, "raw contents aren't a checkout")

    git("worktree", "remove", "--force", join(source, "filtered"))
    scratch.write(bare, { "info/attributes": "" })
    await create(source)
    assert.equal(readFileSync(join(checkout, "readme"), "utf8"), "local branch contents")
    assert.equal(existsSync(scratch.path("contact")), false, "the filter program ran")
  })
}

test("a missing promised object fails without fetching it, and names the checkout left on disk", async (t) => {
  const { bare, source, checkout, origin, git } = atlas(t)
  const blob = git("rev-parse", `${BRANCH}:readme`)
  git("config", "remote.origin.promisor", "true")
  unlinkSync(join(bare, "objects", blob.slice(0, 2), blob.slice(2)))
  await assert.rejects(create(source), final(new RegExp(`\\nCheckout worktree left at ${checkout}$`)))
  assert.equal(existsSync(join(checkout, ".git")), true)
  assert.equal(existsSync(join(checkout, "readme")), false)
  assert.deepEqual(origin.contacts(), [])
})

// --- Races (B41) ---

test("a branch that moves after the component check leaves no checkout and no registration", async (t) => {
  const { scratch, source, checkout, working, registry, git } = atlas(t)
  const owner = working()
  scratch.git("-C", owner, "rm", "-q", "-r", "apps")
  scratch.git("-C", owner, "commit", "-q", "-m", "no apps")
  const component = join(owner, "apps/cli")
  mkdirSync(component, { recursive: true })
  writeFileSync(join(component, "unsaved"), "keep me")
  const before = registry()
  scratch.interceptGit(`case " $* " in *' ls-tree '*)
	"$real_git" "$@"
	exec "$real_git" -C "$TMPDIR/atlas/.bare" update-ref refs/heads/${BRANCH} refs/heads/working;;
esac
exec "$real_git" "$@"`)
  await assert.rejects(create(component),
    refusal(PreflightRefused, `Branch changed or could not be locked: ${BRANCH}. No worktree created.`))
  assert.equal(existsSync(checkout), false)
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
  assert.equal(registry(), before)
  assert.equal(git("rev-parse", BRANCH), git("rev-parse", "working"))
  assert.equal(readFileSync(join(component, "unsaved"), "utf8"), "keep me")
})

test("the branch can't move while its checkout is registered and filled", async (t) => {
  const { scratch, seed, tip, source, checkout, bare, git } = atlas(t)
  scratch.commit(seed, "other")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/other")
  scratch.interceptGit(`case " $* " in *' worktree add '* | *' read-tree '*)
	"$real_git" -C "$TMPDIR/atlas/.bare" update-ref refs/heads/${BRANCH} refs/heads/other 2>/dev/null
	echo $? >>"$TMPDIR/moves";;
esac
exec "$real_git" "$@"`)
  await create(source)
  assert.equal(readFileSync(scratch.path("moves"), "utf8"), "128\n128\n")
  assert.equal(git("rev-parse", BRANCH), tip)
  assert.equal(scratch.git("-C", checkout, "status", "--porcelain"), "")
})

test("the directory is claimed before Git runs, so an empty one made by someone else is never adopted", async (t) => {
  const { scratch, source, checkout } = atlas(t)
  scratch.interceptGit(`case " $* " in *' worktree add '*)
	if mkdir "$TMPDIR/atlas/fix-picker" 2>/dev/null; then touch "$TMPDIR/competitor-won"; fi;;
esac
exec "$real_git" "$@"`)
  assert.equal((await create(source)).destination.path, checkout)
  assert.equal(existsSync(scratch.path("competitor-won")), false)
})

test("a directory that appears after the name was checked is a name conflict and stays", async (t) => {
  const { source } = atlas(t)
  const path = join(source, "late")
  mkdirSync(path)
  await assert.rejects(withReservedChild(path, async () => assert.fail("ran")),
    refusal(ChildNameConflict, `Path already exists: ${path}`))
  assert.equal(existsSync(path), true)
})

test("a checkout moved away during preparation is named where it is; what replaced it is untouched", async (t) => {
  const { scratch, source, checkout, working, git } = atlas(t)
  const owner = working()
  const neighbor = scratch.path("neighbor")
  git("worktree", "add", "-q", "-b", "neighbor", neighbor, "working")
  scratch.commit(neighbor, "neighbor", { readme: "neighbor commit" })
  scratch.interceptGit(`case " $* " in *' worktree add '*)
	"$real_git" "$@" || exit
	mv "$TMPDIR/atlas/fix-picker" "$TMPDIR/else where"
	exec mv "$TMPDIR/neighbor" "$TMPDIR/atlas/fix-picker";;
esac
exec "$real_git" "$@"`)
  await assert.rejects(create(join(owner, "apps/cli")),
    final(new RegExp(`\\nCheckout worktree left at ${scratch.path("else where")}$`)))
  assert.deepEqual(readdirSync(scratch.path("else where")), [".git"], "not filled after the move")
  assert.equal(readFileSync(join(checkout, "readme"), "utf8"), "neighbor commit")
  assert.equal(scratch.git("-C", checkout, "status", "--porcelain"), "")
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git", "fix-picker"])
})

test("a directory that is replaced before Git registers it: nothing is registered", async (t) => {
  const { scratch, tip, source, checkout, registry, git } = atlas(t)
  const before = registry()
  // The swap happens at the last Git command before the registration.
  scratch.interceptGit(`case " $* " in *' config --null --list '*)
	if [ -d "$TMPDIR/atlas/fix-picker" ] && [ -e "$TMPDIR/atlas/.bare/refs/heads/${BRANCH}.lock" ]; then
		mv "$TMPDIR/atlas/fix-picker" "$TMPDIR/moved"
		mkdir "$TMPDIR/atlas/fix-picker"
	fi;;
esac
exec "$real_git" "$@"`)
  await assert.rejects(create(source), final(`Prepared checkout was replaced: ${checkout}`))
  for (const directory of [checkout, scratch.path("moved")]) assert.deepEqual(readdirSync(directory), [])
  assert.equal(registry(), before)
  git("update-ref", `refs/heads/${BRANCH}`, tip)
})

test("a directory that is replaced as Git registers it: never filled, never used, and the message says so", async (t) => {
  const { scratch, source, checkout, git } = atlas(t)
  // The documented gap: after the last check, before Git's own write.
  scratch.interceptGit(`case " $* " in *' worktree add '*)
	mv "$TMPDIR/atlas/fix-picker" "$TMPDIR/moved"
	mkdir "$TMPDIR/atlas/fix-picker"
	[ ! -e "$TMPDIR/occupied" ] || echo theirs >"$TMPDIR/atlas/fix-picker/file";;
esac
exec "$real_git" "$@"`)
  await assert.rejects(create(source), final(`Prepared checkout was replaced: ${checkout}\n` +
    "Git may have registered the directory that took its name."))
  assert.deepEqual([readdirSync(checkout), readdirSync(scratch.path("moved"))], [[".git"], []])

  // Git itself refuses a directory with anything in it.
  git("worktree", "remove", "--force", checkout)
  rmSync(scratch.path("moved"), { recursive: true })
  writeFileSync(scratch.path("occupied"), "")
  const registry = git("worktree", "list", "--porcelain")
  await assert.rejects(create(source), final(/fatal: .* already exists$/))
  assert.deepEqual([readdirSync(checkout), readFileSync(join(checkout, "file"), "utf8")], [["file"], "theirs\n"])
  assert.equal(git("worktree", "list", "--porcelain"), registry)
})

test("a registered checkout that is swapped for a copy is neither filled nor used", async (t) => {
  const { scratch, source, checkout } = atlas(t)
  scratch.interceptGit(`"$real_git" "$@" || exit
case " $* " in *' worktree add '*)
	mv "$TMPDIR/atlas/fix-picker" "$TMPDIR/moved"
	mkdir "$TMPDIR/atlas/fix-picker"
	cp "$TMPDIR/moved/.git" "$TMPDIR/atlas/fix-picker/.git";;
esac`)
  await assert.rejects(create(source),
    final(`Prepared checkout was replaced: ${checkout}\nCheckout worktree left at ${scratch.path("moved")}`))
  for (const directory of [checkout, scratch.path("moved")]) assert.deepEqual(readdirSync(directory), [".git"])
})

test("Git fills the reserved directory itself, not whatever has taken its name by then", async (t) => {
  const { scratch, source, checkout } = atlas(t)
  // The swap happens just before Git's last step, after every check of the path.
  scratch.interceptGit(`case " $* " in *' read-tree '*)
	mv "$TMPDIR/atlas/fix-picker" "$TMPDIR/moved"
	mkdir "$TMPDIR/atlas/fix-picker"
	cp "$TMPDIR/moved/.git" "$TMPDIR/atlas/fix-picker/.git";;
esac
exec "$real_git" "$@"`)
  await assert.rejects(create(source), final(new RegExp(`\\nCheckout worktree left at ${scratch.path("moved")}$`)))
  assert.deepEqual(readdirSync(checkout), [".git"])
  assert.equal(readFileSync(scratch.path("moved/readme"), "utf8"), "local branch contents")
})

test("where directories have no such path, Git refuses to fill what has taken the reserved one's name", async (t) => {
  const { scratch, source, checkout } = atlas(t)
  t.mock.getter(Reservation.prototype, "handle", () => undefined)
  assert.equal((await create(source, "plain")).destination.path, join(source, "plain"))
  assert.equal(readFileSync(join(source, "plain/readme"), "utf8"), "local branch contents")
  scratch.git("-C", scratch.path("atlas/.bare"), "worktree", "remove", "--force", join(source, "plain"))

  // The swap happens after the last check of the path, while Git's options are determined.
  scratch.interceptGit(`case " $* " in *' --git-dir=.git config '*)
	mv "$TMPDIR/atlas/fix-picker" "$TMPDIR/moved"
	mkdir "$TMPDIR/atlas/fix-picker"
	cp "$TMPDIR/moved/.git" "$TMPDIR/atlas/fix-picker/.git";;
esac
exec "$real_git" "$@"`)
  await assert.rejects(create(source), final("The working directory was replaced."))
  for (const directory of [checkout, scratch.path("moved")]) assert.deepEqual(readdirSync(directory), [".git"])
})

test("a filled checkout that is swapped before the launch is refused", async (t) => {
  const { scratch, checkout, working } = atlas(t)
  const owner = working()
  scratch.interceptGit(`"$real_git" "$@" || exit
path="$TMPDIR/atlas/fix-picker"
if [ -f "$path/apps/cli/main" ] && [ ! -d "$TMPDIR/kept" ]; then
	mv "$path" "$TMPDIR/kept"
	mkdir -p "$path/apps/cli"
	cp "$TMPDIR/kept/.git" "$path/.git"
	echo replacement >"$path/apps/cli/untracked"
fi`)
  await assert.rejects(create(join(owner, "apps/cli")), final(/Checkout worktree left at .*\/kept$/))
  assert.equal(readFileSync(join(checkout, "apps/cli/untracked"), "utf8"), "replacement\n")
})

test("a source that disappears during preparation names the checkout left on disk", async (t) => {
  const { scratch, checkout, working } = atlas(t)
  const owner = working()
  scratch.interceptGit(`"$real_git" "$@" || exit
if [ -f "$TMPDIR/atlas/fix-picker/readme" ] && [ -d "$TMPDIR/external checkout/apps/cli" ]; then
	mv "$TMPDIR/external checkout/apps/cli" "$TMPDIR/renamed"
fi`)
  await assert.rejects(create(join(owner, "apps/cli")), final(new RegExp(`\\nCheckout worktree left at ${checkout}$`)))
  assert.equal(existsSync(join(checkout, ".git")), true)
})

test("cancelling kills Git, rejects with the reason and removes the still empty directory", async (t) => {
  const { scratch, tip, source, checkout, git } = atlas(t)
  scratch.interceptGit(`case " $* " in *' worktree add '*) echo $$ >"$TMPDIR/adding"; exec sleep 60;; esac
exec "$real_git" "$@"`)
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const creation = assert.rejects(create(source, "fix-picker", cancel.signal), (error) => error === reason)
  await waitFor("worktree add", () => existsSync(scratch.path("adding")))
  assert.equal(existsSync(checkout), true)
  cancel.abort(reason)
  await creation
  assert.equal(existsSync(checkout), false)
  git("update-ref", `refs/heads/${BRANCH}`, tip)   // the branch lock was released
})

test("cancelling while Git doesn't confirm the branch lock releases the lock and the directory", { timeout: 30_000 }, async (t) => {
  const { scratch, tip, source, bare, checkout, git } = atlas(t)
  scratch.interceptGit(`case " $* " in *' update-ref --no-deref --stdin '*)
	"$real_git" "$@" | { read -r line; touch "$TMPDIR/withheld"; exec sleep 60; }
	exit;;
esac
exec "$real_git" "$@"`)
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const creation = assert.rejects(create(source, "fix-picker", cancel.signal), (error) => error === reason)
  await waitFor("the withheld reply", () => existsSync(scratch.path("withheld")))
  assert.equal(existsSync(checkout), true)
  cancel.abort(reason)
  await creation
  assert.equal(existsSync(checkout), false)
  assert.equal(existsSync(join(bare, `refs/heads/${BRANCH}.lock`)), false)
  git("update-ref", `refs/heads/${BRANCH}`, tip)
})

test("a refusal from Git before registration removes the directory", async (t) => {
  const { scratch, source, checkout } = atlas(t)
  scratch.interceptGit(`case " $* " in *' worktree add '*) echo 'fatal: fixture refusal' >&2; exit 128;; esac
exec "$real_git" "$@"`)
  await assert.rejects(create(source), final("fatal: fixture refusal"))
  assert.equal(existsSync(checkout), false)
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

// --- Clone repo's branches ---

/** Container "widget": a clone whose branches are main, and topic/one which only origin has. */
function widget(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.install(t)
  const seed = scratch.init("seed")
  const main = scratch.commit(seed, "main", { readme: "main" })
  scratch.git("-C", seed, "switch", "-q", "-c", "topic/one")
  const topic = scratch.commit(seed, "topic", { readme: "topic" })
  const origin = scratch.hostedOrigin(seed, ADDRESS)
  const bare = scratch.clonedContainer("widget", ADDRESS)
  scratch.git("-C", bare, "fetch", "-q", "origin")
  scratch.git("-C", bare, "symbolic-ref", "HEAD", "refs/heads/main")
  scratch.git("-C", bare, "branch", "-q", "-D", "topic/one")
  const source = scratch.path("widget")
  const verified: unknown[][] = []
  const verifyBare = async (...args: unknown[]) => { verified.push(args); return bare }
  return {
    scratch, main, topic, origin, bare, source, verified, verifyBare,
    git: (...args: string[]) => scratch.git("-C", bare, ...args).trim(),
    clone: (branch: string, child: string, kind?: "local" | "remote") =>
      createClonedCheckout(source, "acme/widget", branch, child, { verifyBare, ...(kind ? { kind } : {}) }),
    /** The checkout, its index and its branch are at commit. */
    assertCheckout: (child: string, branch: string, commit: string) => {
      const there = (...args: string[]) => scratch.git("-C", join(source, child), ...args).trim()
      assert.deepEqual([there("symbolic-ref", "HEAD"), there("rev-parse", "HEAD"), there("status", "--porcelain")],
        [`refs/heads/${branch}`, commit, ""])
    },
  }
}

/** Run script before each Git command of the code under test that matches the shell pattern. It has "$real_git" and $bare. */
function before(scratch: ScratchGit, pattern: string, script: string): void {
  scratch.interceptGit(`bare="$TMPDIR/widget/.bare"\ncase " $* " in ${pattern})\n${script};;\nesac\nexec "$real_git" "$@"`)
}

test("an origin-only branch becomes a tracking branch in a hyphenated directory without another fetch", async (t) => {
  const { scratch, topic, origin, bare, source, verified, verifyBare } = widget(t)
  const contacts = origin.contacts().length
  const config = readFileSync(join(bare, "config"), "utf8")
  const prepared = await createClonedCheckout(source, "acme/widget", "topic/one", "topic-one", { verifyBare, kind: "remote" })
  const checkout = join(source, "topic-one")
  assert.deepEqual(prepared.snapshot, { path: checkout, target: checkout, identity: prepared.destination.identity,
    branch: "topic/one", cloneRepository: "acme/widget" })
  assert.equal(readFileSync(join(checkout, "readme"), "utf8"), "topic")
  assert.equal(scratch.git("-C", checkout, "rev-parse", "HEAD").trim(), topic)
  assert.equal(scratch.git("-C", checkout, "status", "--porcelain"), "")
  assert.equal(scratch.git("-C", checkout, "rev-parse", "--symbolic-full-name", "@{upstream}").trim(),
    "refs/remotes/origin/topic/one")
  assert.ok(readFileSync(join(bare, "config"), "utf8").startsWith(config), "origin's own configuration is unchanged")
  assert.deepEqual(verified.map((args) => args.slice(0, 2)), [[source, "acme/widget"]])
  assert.equal(origin.contacts().length, contacts)
})

test("a cloned local branch is checked out as it is, without tracking", async (t) => {
  const { scratch, main, bare, source, verifyBare } = widget(t)
  await createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare })
  assert.equal(scratch.git("-C", join(source, "main"), "rev-parse", "HEAD").trim(), main)
  assert.equal(scratch.git("-C", bare, "config", "--default", "none", "--get", "branch.main.remote").trim(), "none")
})

test("Clone repo rechecks origin before creating and launching, and what kind of branch was selected", async (t) => {
  const { scratch, bare, source, verifyBare } = widget(t)
  const changed = async () => { throw new Refusal("Requested acme/widget, but the destination origin identifies acme/other.") }
  await assert.rejects(createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare: changed }),
    final(/identifies acme\/other/))
  await assert.rejects(createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare, kind: "remote" }),
    final("Branch changed since selection: main is now local"))
  await assert.rejects(createClonedCheckout(source, "acme/widget", "topic/one", ".git", { verifyBare }),
    refusal(ChildNameConflict, "Directory name reserved for Git: .git"))
  assert.equal(scratch.git("-C", bare, "worktree", "list").trim().split("\n").length, 1)

  const { snapshot } = await createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare })
  assert.equal((await verifySelectedCheckout(source, snapshot, { verifyBare })).path, join(source, "main"))
  await assert.rejects(verifySelectedCheckout(source, snapshot, { verifyBare: changed }), refusal(Refusal, /identifies/))
  await assert.rejects(verifySelectedCheckout(source, snapshot), /verifyBare is needed/)
})

test("a tracking setup that fails is final and names the checkout left on disk", async (t) => {
  const { scratch, source, verifyBare } = widget(t)
  scratch.interceptGit(`case " $* " in *' branch.topic/one.merge '*) echo 'fatal: fixture refusal' >&2; exit 1;; esac
exec "$real_git" "$@"`)
  const checkout = join(source, "topic-one")
  await assert.rejects(createClonedCheckout(source, "acme/widget", "topic/one", "topic-one", { verifyBare }),
    final(`Could not configure branch tracking for topic/one: fatal: fixture refusal\nCheckout worktree left at ${checkout}`))
  assert.equal(existsSync(join(checkout, "readme")), true)
})

test("an origin-only branch is taken at the commit it was listed at now, wherever origin's ref goes meanwhile", async (t) => {
  const { scratch, main, topic, git, clone, assertCheckout } = widget(t)
  // Every step from the branch's creation on finds origin's ref elsewhere.
  before(scratch, "*' update-ref '* | *' worktree add '* | *' read-tree '*",
    `"$real_git" --git-dir="$bare" update-ref refs/remotes/origin/topic/one ${main}`)
  await clone("topic/one", "topic-one", "remote")
  assertCheckout("topic-one", "topic/one", topic)
  assert.equal(git("rev-parse", "refs/remotes/origin/topic/one"), main, "the ref did move")
})

for (const [kind, branch, child] of [["remote", "topic/one", "topic-one"], ["local", "main", "main"]] as const) {
  test(`a cloned ${kind} branch can't move while its checkout is registered, filled and set up`, async (t) => {
    const { scratch, main, topic, clone, assertCheckout } = widget(t)
    const [tip, other] = kind === "remote" ? [topic, main] : [main, topic]
    before(scratch, `*' worktree add '* | *' read-tree '* | *' branch.${branch}.'*`,
      `"$real_git" --git-dir="$bare" update-ref refs/heads/${branch} ${other} 2>/dev/null; echo $? >>"$TMPDIR/moves"`)
    await clone(branch, child, kind)
    assert.equal(readFileSync(scratch.path("moves"), "utf8"), "128\n".repeat(kind === "remote" ? 4 : 2))
    assertCheckout(child, branch, tip)
  })
}

test("a name that something takes before an origin-only branch is created is refused, and what took it stays", async (t) => {
  const { scratch, main, topic, source, git, clone } = widget(t)
  const registry = git("worktree", "list", "--porcelain")
  for (const [take, taken] of [
    ["symbolic-ref refs/heads/topic/one refs/heads/somebody-else", "refs/heads/somebody-else"],   // dangling
    [`update-ref refs/heads/topic/one ${main}`, ""], [`update-ref refs/heads/topic/one ${topic}`, ""],
  ] as const) {
    before(scratch, "*' update-ref --no-deref refs/heads/topic/one '*", `"$real_git" --git-dir="$bare" ${take}`)
    const refs = () => git("for-each-ref", "--format=%(refname) %(objectname)")
    const listed = refs()
    await assert.rejects(clone("topic/one", "topic-one", "remote"), final(/^(?:fatal|error): /))
    if (taken) {
      assert.equal(git("symbolic-ref", "refs/heads/topic/one"), taken)
      assert.equal(refs(), listed, "the other name's target wasn't created")
      git("symbolic-ref", "--delete", "refs/heads/topic/one")
    } else {
      assert.equal(git("rev-parse", "refs/heads/topic/one"), take.split(" ").at(-1))
      git("update-ref", "-d", "refs/heads/topic/one")
    }
    assert.equal(refs(), listed)
  }
  assert.equal(git("worktree", "list", "--porcelain"), registry)
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
})

test("a cloned branch that moves before Git locks it gets no checkout", async (t) => {
  const { scratch, main, topic, source, git, clone } = widget(t)
  const registry = git("worktree", "list", "--porcelain")
  for (const [branch, kind, other, message] of [
    ["main", "local", topic, "Branch changed or could not be locked: main. No checkout prepared."],
    ["topic/one", "remote", main, "Branch changed after creation: topic/one. No checkout prepared."],
  ] as const) {
    before(scratch, "*' update-ref --no-deref --stdin '*", `"$real_git" --git-dir="$bare" update-ref refs/heads/${branch} ${other}`)
    await assert.rejects(clone(branch, "child", kind), final(message))
    assert.equal(git("rev-parse", `refs/heads/${branch}`), other)
  }
  assert.equal(git("worktree", "list", "--porcelain"), registry)
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
})

test("creating a cloned branch and its checkout runs no hook", async (t) => {
  const { scratch, main, bare, git, clone } = widget(t)
  const ran = scratch.path("ran")
  mkdirSync(ran)
  for (const hook of ["reference-transaction", "post-checkout", "post-index-change"]) {
    scratch.write(bare, { [`hooks/${hook}`]: `#!/bin/sh\ncat >/dev/null\ntouch "$TMPDIR/ran/${hook}"\n` })
    chmodSync(join(bare, "hooks", hook), 0o755)
  }
  await clone("topic/one", "topic-one", "remote")
  await clone("main", "main", "local")
  assert.deepEqual(readdirSync(ran), [])
  git("branch", "control", main)
  assert.deepEqual(readdirSync(ran), ["reference-transaction"], "the hooks work")
})

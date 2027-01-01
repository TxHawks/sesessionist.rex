// Checkout creation (src/git/worktree-create.ts) while others change the branch or the directory, with faults injected at the
// Git boundary. Covers B41 (the branch lock and the directory reservation), also when it's cancelled.
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { ChildNameConflict, PreflightRefused } from "../../src/git/branches.ts"
import { Reservation, withReservedChild } from "../../src/git/worktree-create.ts"
import { waitFor } from "../support/git-fixture.ts"
import { refusal } from "../support/refusal.ts"
import { BRANCH, atlas, create, final } from "../support/checkouts.ts"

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

// A typed branch name (src/git/origin.ts) against scratch repositories: what it stands for, and the branch and checkout
// made of it. Covers B40 (a local branch, or a new one that starts locally; creation at the confirmed commit), with B31's
// refusals and B41's ref safety for named branches. How origin's branch is fetched is in git-origin-fetch.test.ts, how it
// goes on without origin in git-origin-offline.test.ts, and Clone repo's refresh in git-origin-refresh.test.ts. Screens
// and sessions belong to W6a and W6b.
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { PreflightRefused, listLocalBranches } from "../../src/git/branches.ts"
import { createNamedCheckout, previewNamedBranch } from "../../src/git/origin.ts"
import { refusal } from "../support/refusal.ts"
import { ADDRESS, SHOWN, final, atlas } from "../support/origin.ts"

// --- Named branches (B40) ---

test("the name of a local branch gives its row, online and offline, without contacting origin", async (t) => {
  const { connect, git, main, source, original, origin, identityOf } = atlas(t)
  connect()
  git("branch", "keep/local", main)
  const identity = await identityOf(source)
  const { rows } = await listLocalBranches(source, SHOWN)
  for (const offline of [false, true]) {
    const named = await previewNamedBranch(source, "keep/local", { ...SHOWN, identity, offline })
    assert.deepEqual(named, { kind: "listed", row: rows.find((row) => row.name === "keep/local") })
  }
  // An existing checkout is offered as in the list, matched against the running sessions.
  const roots = new Map([["session:one", original]])
  const running = await previewNamedBranch(source, "main", { baseName: "Desk", roots, identity })
  assert.ok(running.kind === "listed" && running.row.choice.action === "switch")
  assert.equal(running.row.snapshot?.localRepository, identity)
  assert.deepEqual(origin.contacts(), [])
})

test("without an origin, a new branch starts at the default branch and tracks nothing", async (t) => {
  const { scratch, main, source, propose, create, assertCheckout, pullsFrom } = atlas(t)
  scratch.git("-C", source, "remote", "add", "elsewhere", scratch.path("origin.git"))
  const proposal = await propose("fix/menu")
  assert.deepEqual(proposal, { name: "fix/menu", path: join(source, "fix-menu"), commit: main, basis: "main",
    detail: "No origin configured; creating a local branch.", trackingNote: "", track: false })
  const { destination, snapshot } = await create(proposal, "fix-menu")
  assertCheckout("fix/menu", "fix-menu", main)
  assert.equal(destination.target, join(source, "fix-menu"))
  assert.equal(snapshot.branch, "fix/menu")
  assert.ok(snapshot.localRepository)
  assert.deepEqual(pullsFrom("fix/menu"), ["", ""])
})

test("a branch that origin doesn't have starts at the selected checkout's commit, even a detached one, in its component", async (t) => {
  const { scratch, source, connect, feature, propose, create, assertCheckout, pullsFrom, atOrigin, origin } = atlas(t)
  connect()
  const { checkout, tip, component, assertUnchanged } = feature()
  scratch.git("-C", checkout, "switch", "-q", "--detach")
  const refs = atOrigin("show-ref")
  const proposal = await propose("ui/fix", { from: component })
  assert.deepEqual(proposal, { name: "ui/fix", path: join(source, "ui-fix"), commit: tip, basis: "selected checkout feature",
    detail: "No exact branch on origin; creating a local branch.", trackingNote: "", track: false })
  const { destination } = await create(proposal, "ui-fix", component)
  assert.equal(destination.target, join(source, "ui-fix/apps/cli"))
  assertCheckout("ui/fix", "ui-fix", tip)
  assert.equal(readFileSync(join(destination.target, "tool"), "utf8"), "committed work")
  assert.deepEqual(pullsFrom("ui/fix"), ["", ""])
  assertUnchanged()
  assert.equal(atOrigin("show-ref"), refs)
  assert.deepEqual(origin.contacts(), [ADDRESS])
})

test("names that Git doesn't take literally are refused without contacting origin", async (t) => {
  const { scratch, main, bare, connect, origin, propose } = atlas(t)
  connect()
  for (const name of ["", "a..b", "-x", "a b", "topic.lock", "HEAD", "a\n"]) {
    await assert.rejects(propose(name), final(/not a valid branch name/), JSON.stringify(name))
  }
  for (const name of ["a\0b", "a\ud800"]) await assert.rejects(propose(name), final("Enter a literal branch name."))
  // Git expands this to the previously checked out branch.
  mkdirSync(join(bare, "logs"), { recursive: true })
  writeFileSync(join(bare, "logs/HEAD"), `${main} ${main} Fixture <fixture@example.test> 1700000000 +0000\tcheckout: moving from other to main\n`)
  assert.equal(scratch.git("-C", bare, "check-ref-format", "--branch", "@{-1}"), "other\n")
  await assert.rejects(propose("@{-1}"), final("Enter a literal branch name."))
  assert.deepEqual(origin.contacts(), [])
})

test("a start that can't be resolved is explained", async (t) => {
  const { scratch, git, bare, propose, main } = atlas(t)
  const unborn = scratch.addCheckout(bare, "unborn", "unborn")
  await assert.rejects(propose("topic", { from: unborn }), final(/^fatal: /))
  git("symbolic-ref", "HEAD", "refs/remotes/origin/main")
  await assert.rejects(propose("topic"), final("Cannot resolve the default branch."))
  git("update-ref", "--no-deref", "HEAD", main)
  await assert.rejects(propose("topic"), final(/^fatal: ref HEAD is not a symbolic ref/))
})

// --- Creation at the confirmed commit (B40, B41) ---

test("a component missing from the fetched commit is refused before anything is created", async (t) => {
  const { git, connect, feature, publish, propose, create, registry, assertNoBranch } = atlas(t)
  connect()
  const { component, assertUnchanged } = feature()
  publish("topic", { "apps/other/tool": "moved" })
  const proposal = await propose("topic", { from: component })
  const before = [registry(), git("for-each-ref")]
  await assert.rejects(create(proposal, "topic", component), refusal(PreflightRefused,
    "apps/cli is not a directory in the starting commit for topic. No worktree created."))
  assert.deepEqual([registry(), git("for-each-ref")], before)
  assertNoBranch("topic")
  assertUnchanged()
})

test("a name taken after the confirmation is refused, and what took it stays", async (t) => {
  const { scratch, main, bare, source, git, propose, create, registry } = atlas(t)
  const proposal = await propose("topic")

  // A dangling symbolic ref: `worktree add -b` would create its target.
  git("symbolic-ref", "refs/heads/topic", "refs/heads/somebody-else")
  const before = registry()
  await assert.rejects(create(proposal, "topic"), final(/^(?:fatal|error): /))
  assert.equal(git("symbolic-ref", "refs/heads/topic"), "refs/heads/somebody-else")
  assert.equal(git("for-each-ref", "refs/heads/somebody-else"), "")
  git("symbolic-ref", "--delete", "refs/heads/topic")

  // A branch at the very same commit.
  git("update-ref", "refs/heads/topic", main)
  await assert.rejects(create(proposal, "topic"), final(/^(?:fatal|error): /))
  assert.equal(git("rev-parse", "refs/heads/topic"), main)
  assert.equal(registry(), before)
  assert.equal(existsSync(join(source, "topic")), false)
  git("update-ref", "-d", "refs/heads/topic")

  // An unborn checkout has no ref, but creating it would give that checkout a commit.
  const unborn = scratch.addCheckout(bare, "unborn", "topic")
  await assert.rejects(create(proposal, "topic"), final("A checkout is already registered for topic"))
  assert.equal(git("for-each-ref", "refs/heads/topic"), "")
  assert.equal(scratch.git("-C", unborn, "symbolic-ref", "HEAD").trim(), "refs/heads/topic")
})

test("a new branch that moves before its checkout is made gets none", async (t) => {
  const { scratch, source, git, publish, originPath, propose, create, registry } = atlas(t)
  const proposal = await propose("topic")
  const other = publish("other")
  git("fetch", "-q", originPath, "other")
  const before = registry()
  scratch.interceptGit(`"$real_git" "$@"; status=$?
case " $* " in *' update-ref --no-deref refs/heads/topic '*) "$real_git" --git-dir="$TMPDIR/atlas/.bare" update-ref refs/heads/topic ${other};; esac
exit $status`)
  await assert.rejects(create(proposal, "topic"), final("Branch changed after creation: topic. No checkout prepared."))
  assert.equal(git("rev-parse", "refs/heads/topic"), other)
  assert.equal(registry(), before)
  assert.equal(existsSync(join(source, "topic")), false)
})

test("creating the branch runs no hook", async (t) => {
  const { scratch, bare, propose, create, main, assertCheckout } = atlas(t)
  const proposal = await propose("topic")
  mkdirSync(join(bare, "hooks"), { recursive: true })
  writeFileSync(join(bare, "hooks/reference-transaction"), '#!/bin/sh\necho "$1" >>"$TMPDIR/hooked"\n', { mode: 0o755 })
  scratch.git("-C", bare, "update-ref", "refs/heads/control", main)
  assert.equal(existsSync(scratch.path("hooked")), true, "the hook works")
  rmSync(scratch.path("hooked"))
  await create(proposal, "topic")
  assertCheckout("topic", "topic", main)
  assert.equal(existsSync(scratch.path("hooked")), false)
})

test("a repository that was replaced after its listing is refused", async (t) => {
  const { scratch, source, bare, connect, origin, identityOf, propose } = atlas(t)
  connect()
  const identity = await identityOf(source)
  const proposal = await propose("topic", { offline: true })
  const aside = scratch.path("aside")
  renameSync(bare, aside)
  scratch.git("clone", "-q", "--bare", "--", aside, bare)
  const changed = final(`Repository changed since branch selection: ${source}`)
  await assert.rejects(previewNamedBranch(source, "topic", { ...SHOWN, identity }), changed)
  await assert.rejects(createNamedCheckout(source, identity, proposal, "topic"), changed)
  assert.equal(existsSync(join(source, "topic")), false)
  assert.deepEqual(origin.contacts(), [])
})

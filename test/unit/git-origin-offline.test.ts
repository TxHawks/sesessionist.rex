// "Continue offline" with a typed branch name (src/git/origin.ts), against scratch repositories with an origin that they
// can't reach, or don't ask. Covers B40: the tip last fetched, how it's recognised as origin's, and the local start.
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, readdirSync, rmSync, unlinkSync } from "node:fs"
import { join } from "node:path"
import { ChildNameConflict, TRACKING_NOTE } from "../../src/git/branches.ts"
import { OriginCheckFailed } from "../../src/git/origin.ts"
import { refusal } from "../support/refusal.ts"
import { final, atlas } from "../support/origin.ts"

/** Remove an object, as if a partial clone hadn't fetched it. */
function forget(bare: string, object: string): void {
  unlinkSync(join(bare, "objects", object.slice(0, 2), object.slice(2)))
}

test("offline, the last fetched tip is used and stays confirmed while its ref moves and the directory is edited", async (t) => {
  for (const namespace of ["origin", "alternate"]) {
    await t.test(namespace, async (t) => {
      const { source, git, connect, publish, originPath, origin, propose, create, assertCheckout, upstream } = atlas(t)
      connect()
      git("config", "remote.origin.fetch", `+refs/heads/*:refs/remotes/${namespace}/*`)
      const cached = publish("fix/menu")
      git("fetch", "-q", "origin")
      publish("fix/menu", {}, cached)
      git("fetch", "-q", originPath, "main")   // the record of the first fetch is gone, and isn't needed
      const contacts = origin.contacts().length
      const proposal = await propose("fix/menu", { offline: true })
      assert.deepEqual(proposal, { name: "fix/menu", path: join(source, "fix-menu"), commit: cached,
        basis: "origin/fix/menu (last fetched)", detail: "Create local tracking branch.", trackingNote: "", track: true })
      mkdirSync(join(source, "fix-menu"))
      await assert.rejects(create(proposal, "fix-menu"), refusal(ChildNameConflict, `Path already exists: ${join(source, "fix-menu")}`))
      assert.equal(git("for-each-ref", "refs/heads/fix"), "")   // nothing was created
      git("fetch", "-q", originPath, `refs/heads/fix/menu:refs/remotes/${namespace}/fix/menu`)
      await create(proposal, "review")
      assertCheckout("fix/menu", "review", cached)
      assert.equal(upstream("fix/menu"), `refs/remotes/${namespace}/fix/menu`)
      assert.deepEqual(readdirSync(join(source, "fix-menu")), [])
      assert.equal(origin.contacts().length, contacts)
    })
  }
})

test("offline, the configured tracking ref comes before others that hold origin's branch", async (t) => {
  const { git, main, connect, publish, propose } = atlas(t)
  connect()
  // A mapping of an abbreviated name doesn't count for Git's upstream lookup, although Git fetches by it.
  git("config", "remote.origin.fetch", "+topic:refs/remotes/alternate/topic")
  const other = publish("topic")
  git("fetch", "-q", "origin")
  assert.equal(git("rev-parse", "refs/remotes/alternate/topic"), other)
  git("update-ref", "refs/remotes/origin/topic", main)
  git("config", "--add", "remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*")
  const configured = await propose("topic", { offline: true })
  assert.deepEqual([configured.commit, configured.trackingNote, configured.track], [main, "", true])
  // An older bare clone has no mapping, but Clone repo fetches into the usual place.
  git("config", "--unset-all", "remote.origin.fetch")
  const unmapped = await propose("topic", { offline: true })
  assert.deepEqual([unmapped.commit, unmapped.trackingNote, unmapped.track], [main, TRACKING_NOTE, true])
})

test("offline, a branch that was never fetched starts locally, and says so", async (t) => {
  const { source, main, git, connect, publish, feature, origin, propose, create, assertCheckout, upstream } = atlas(t)
  connect()
  publish("topic")
  const detail = "Continuing offline with no last fetched tip; creating a local branch."
  const proposal = await propose("topic", { offline: true })
  assert.deepEqual(proposal, { name: "topic", path: join(source, "topic"), commit: main, basis: "main", detail,
    trackingNote: "", track: false })
  await create(proposal, "topic")
  assertCheckout("topic", "topic", main)
  assert.equal(upstream("topic"), "")

  // A symbolic tracking ref is an alias, no evidence of origin's branch.
  const { tip, component } = feature()
  git("symbolic-ref", "refs/remotes/origin/fix/offline", "refs/heads/main")
  const nested = await propose("fix/offline", { from: component, offline: true })
  assert.deepEqual([nested.commit, nested.basis, nested.detail], [tip, "selected checkout feature", detail])
  assert.deepEqual(origin.contacts(), [])
})

test("a cached tip whose commit isn't here doesn't keep origin from being asked, and offline it's not used", async (t) => {
  const { bare, main, git, connect, publish, origin, propose } = atlas(t)
  connect()
  const promised = publish("topic")
  git("fetch", "-q", "origin")
  git("config", "remote.origin.promisor", "true")
  forget(bare, promised)
  origin.mode("fail")
  await assert.rejects(propose("topic"), refusal(OriginCheckFailed, /^Couldn't check origin/))
  const contacts = origin.contacts().length
  origin.mode("serve")   // a lazy fetch would succeed
  const proposal = await propose("topic", { offline: true })
  assert.deepEqual([proposal.commit, proposal.basis], [main, "main"])
  assert.equal(origin.contacts().length, contacts)
  // Once origin answers, its commit is here again.
  const online = await propose("topic")
  assert.deepEqual([online.commit, online.basis, online.track], [promised, "origin/topic", true])
  assert.match(online.trackingNote, /^Could not update refs\/remotes\/origin\/topic;/)
})

test("offline, a missing file fails the creation without contacting origin, and names what is left", async (t) => {
  const { scratch, source, git, bare, connect, publish, origin, propose, create } = atlas(t)
  connect()
  const tip = publish("topic", { tool: "promised" })
  git("fetch", "-q", "origin")
  git("config", "remote.origin.promisor", "true")
  const proposal = await propose("topic", { offline: true })
  assert.equal(proposal.commit, tip)
  forget(bare, scratch.git("-C", bare, "rev-parse", tip + ":tool").trim())
  const contacts = origin.contacts().length
  await assert.rejects(create(proposal, "topic"), final(new RegExp(`\nCheckout worktree left at ${join(source, "topic")}$`)))
  assert.equal(origin.contacts().length, contacts)
})

test("offline, a branch fetched by an abbreviated name is recognised by its fetch record", async (t) => {
  for (const [from, inCheckout] of [["topic", false], ["heads/topic", true]] as const) {
    await t.test(`${from}, fetched in ${inCheckout ? "a checkout" : "the repository"}`, async (t) => {
      const { scratch, bare, original, git, connect, publish, propose, create, assertCheckout, pullsFrom } = atlas(t)
      connect()
      const tip = publish("topic")
      git("config", "remote.origin.fetch", `+${from}:refs/remotes/alternate/topic`)
      scratch.git("-C", inCheckout ? original : bare, "fetch", "-q", "origin")
      const proposal = await propose("topic", { offline: true })
      assert.deepEqual([proposal.commit, proposal.basis, proposal.trackingNote], [tip, "origin/topic (last fetched)", TRACKING_NOTE])
      await create(proposal, "topic")
      assertCheckout("topic", "topic", tip)
      assert.deepEqual(pullsFrom("topic"), ["origin", "refs/heads/topic"])
    })
  }
})

test("offline, a fetch record counts for origin's address in each of Git's forms, without its credentials", async (t) => {
  const { scratch, bare, git, connect, publish, propose } = atlas(t)
  // Real fetches over ssh, whose command is a stand-in that serves origin.git here.
  scratch.env.GIT_SSH_COMMAND = scratch.command("fixture-ssh", 'exec git upload-pack "$TMPDIR/origin.git"\n')
  scratch.env.GIT_SSH_VARIANT = "simple"
  scratch.env.GIT_ALLOW_PROTOCOL = "file:ssh"
  const tip = publish("topic")
  connect()
  git("config", "remote.origin.fetch", "+topic:refs/remotes/origin/topic")
  for (const url of ["git@fixture.invalid:acme/atlas.git", "ssh://git@fixture.invalid/acme/atlas.git//",
    "fixture.invalid:acme/atlas"]) {
    git("config", "remote.origin.url", url)
    rmSync(join(bare, "FETCH_HEAD"), { force: true })
    git("fetch", "-q", "origin")
    assert.equal((await propose("topic", { offline: true })).commit, tip, url)
  }
  // The same branch and commit fetched from elsewhere prove nothing about origin.
  git("config", "remote.origin.url", "git@fixture.invalid:other/atlas.git")
  assert.equal((await propose("topic", { offline: true })).basis, "main")
})

test("offline, a ref that another branch of origin fills isn't taken for the named one", async (t) => {
  const { scratch, main, original, git, connect, publish, originPath, origin, propose } = atlas(t)
  connect()
  publish("other")
  git("config", "remote.origin.fetch", "+refs/heads/other:refs/remotes/origin/topic")
  git("fetch", "-q", "origin")
  assert.equal((await propose("topic", { offline: true })).commit, main)

  // heads/two names origin's branch two here, not a branch heads/two.
  const two = publish("two")
  git("config", "remote.origin.fetch", "+heads/two:refs/remotes/alternate/heads/two")
  git("fetch", "-q", "origin")
  assert.equal(git("rev-parse", "refs/remotes/alternate/heads/two"), two)
  // Another remote's record of a branch heads/two at the same commit isn't evidence about origin either.
  const unrelated = scratch.path("unrelated.git")
  scratch.git("clone", "-q", "--bare", "--", originPath, unrelated)
  scratch.git("-C", unrelated, "branch", "heads/two", two)
  scratch.git("-C", original, "fetch", "-q", unrelated, "refs/heads/heads/two")
  const contacts = origin.contacts().length
  const proposal = await propose("heads/two", { offline: true })
  assert.deepEqual([proposal.commit, proposal.basis, proposal.track], [main, "main", false])
  assert.equal(origin.contacts().length, contacts)
})

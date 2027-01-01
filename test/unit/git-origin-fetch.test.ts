// A typed name that's a branch of origin's (src/git/origin.ts), against scratch repositories whose origin is a local bare one.
// Covers B40 (origin's fresh tip with tracking, a tip that moves or vanishes meanwhile, Retry after a failure, the time
// limit, a cancel) and B41's ref safety for it. No contact with origin runs a hook of this machine (B40).
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { TRACKING_NOTE } from "../../src/git/branches.ts"
import { OriginCheckFailed } from "../../src/git/origin.ts"
import { ScratchGit, isRunning, waitFor } from "../support/git-fixture.ts"
import { refusal } from "../support/refusal.ts"
import { NEVER_MS, timeLimit, recordRefHooks, assertHooksWork, atlas } from "../support/origin.ts"

/** The process ID that a beforeFetch script has left in "fetching". */
function fetching(scratch: ScratchGit): number | false {
  const path = scratch.path("fetching")
  return existsSync(path) && (Number(readFileSync(path, "utf8")) || false)
}

test("origin's branch is taken at its tip now, not as cached, and tracked", async (t) => {
  const { scratch, source, git, connect, feature, publish, propose, create, assertCheckout, upstream, pullsFrom, atOrigin,
    origin, assertNoLeftovers } = atlas(t)
  connect()
  const { component, assertUnchanged } = feature()
  const cached = publish("fix/menu")   // without apps/cli
  git("fetch", "-q", "origin")
  const fresh = publish("fix/menu", { "apps/cli/tool": "fresh from origin" }, cached)
  const refs = atOrigin("show-ref")
  const fetched = readFileSync(join(source, ".bare/FETCH_HEAD"))
  const contacts = origin.contacts().length
  const proposal = await propose("fix/menu", { from: component })
  assert.deepEqual(proposal, { name: "fix/menu", path: join(source, "fix-menu"), commit: fresh, basis: "origin/fix/menu",
    detail: "Create local tracking branch.", trackingNote: "", track: true })
  assert.equal(git("rev-parse", "refs/remotes/origin/fix/menu"), fresh)
  assert.equal(git("for-each-ref", "refs/heads/fix"), "")
  assert.deepEqual(readFileSync(join(source, ".bare/FETCH_HEAD")), fetched)   // other fetches keep their record
  assertNoLeftovers()
  assert.equal(origin.contacts().length, contacts + 2)

  origin.mode("fail")   // creation doesn't need origin
  const { destination } = await create(proposal, "fix-menu", component)
  assertCheckout("fix/menu", "fix-menu", fresh)
  assert.equal(readFileSync(join(destination.target, "tool"), "utf8"), "fresh from origin")
  assert.equal(upstream("fix/menu"), "refs/remotes/origin/fix/menu")
  assert.deepEqual(pullsFrom("fix/menu"), ["origin", "refs/heads/fix/menu"])
  assertUnchanged()
  assert.equal(origin.contacts().length, contacts + 2)
  assert.equal(atOrigin("show-ref"), refs)
  assert.equal(scratch.git("-C", source, "config", "--get-all", "remote.origin.fetch").trim(), "+refs/heads/*:refs/remotes/origin/*")
})

test("a branch that advances between the check and the fetch is taken at its new tip, never into local branches", async (t) => {
  const { main, git, connect, publish, beforeFetch, atOrigin, propose, create, assertCheckout, pullsFrom } = atlas(t)
  connect()
  const fresh = publish("topic")
  atOrigin("update-ref", "refs/heads/topic", main)
  beforeFetch(`git -C "$TMPDIR/origin.git" update-ref refs/heads/topic ${fresh}`)
  git("config", "remote.origin.fetch", "+refs/heads/*:refs/heads/*")   // a mirror
  const proposal = await propose("topic")
  assert.deepEqual([proposal.commit, proposal.basis, proposal.trackingNote], [fresh, "origin/topic", TRACKING_NOTE])
  assert.equal(git("for-each-ref", "--format=%(refname)", "refs/heads"), "refs/heads/main")
  assert.equal(git("rev-parse", "refs/remotes/origin/topic"), fresh)
  await create(proposal, "topic")
  assertCheckout("topic", "topic", fresh)
  assert.deepEqual(pullsFrom("topic"), ["origin", "refs/heads/topic"])
})

test("checking a name at origin, which fetches it and updates its tracking ref, runs no hook", async (t) => {
  const { scratch, bare, git, publish, connect, propose } = atlas(t)
  connect()
  const topic = publish("topic")
  const hooked = recordRefHooks(scratch, bare)
  assert.equal((await propose("topic")).commit, topic)
  assert.equal(git("rev-parse", "refs/remotes/origin/topic"), topic)
  assertHooksWork(scratch, bare, hooked)
})

test("a branch that vanishes before the fetch isn't confused with the one Git takes instead", async (t) => {
  const { main, git, connect, publish, beforeFetch, atOrigin, propose, registry, assertNoBranch, assertNoLeftovers } = atlas(t)
  connect()
  publish("topic")
  publish("refs/heads/topic")
  beforeFetch(`git -C "$TMPDIR/origin.git" update-ref -d refs/heads/topic`)
  const before = registry()
  await assert.rejects(propose("topic"), refusal(OriginCheckFailed, /^Couldn't check origin for topic\./))
  assert.equal(git("for-each-ref", "refs/remotes/origin/topic"), "")
  assert.equal(atOrigin("for-each-ref", "--format=%(refname)", "refs/heads/topic"), "")
  // Retry: origin has no exact branch now, only refs/heads/refs/heads/topic.
  const retried = await propose("topic")
  assert.deepEqual([retried.commit, retried.basis, retried.track], [main, "main", false])
  assertNoBranch("topic")
  assertNoLeftovers()
  assert.equal(registry(), before)
})

test("a cached branch that origin no longer has isn't used, and a relative origin address works", async (t) => {
  const { scratch, main, bare, git, connect, publish, atOrigin, originPath, propose, create, assertCheckout, upstream } = atlas(t)
  connect(relative(bare, originPath))
  publish("topic")
  const stays = publish("stays")
  scratch.git("-C", bare, "fetch", "-q", "origin")
  atOrigin("update-ref", "-d", "refs/heads/topic")
  assert.equal((await propose("stays")).commit, stays)
  const proposal = await propose("topic")
  assert.deepEqual([proposal.commit, proposal.basis], [main, "main"])
  await create(proposal, "topic")
  assertCheckout("topic", "topic", main)
  assert.equal(upstream("topic"), "")
  assert.notEqual(git("for-each-ref", "refs/remotes/origin/topic"), "", "the cached ref was pruned")
})

test("a tracking ref that can't be updated is left alone, and the branch still pulls from origin", async (t) => {
  const { main, git, connect, publish, beforeFetch, atOrigin, propose, create, assertCheckout, pullsFrom } = atlas(t)
  connect()
  const note = (ref: string) =>
    `Could not update refs/remotes/origin/${ref}; existing refs were left alone. Tracking will be configured by name.`

  // Symbolic: its target isn't written through it.
  const alias = publish("alias")
  git("symbolic-ref", "refs/remotes/origin/alias", "refs/heads/main")
  const symbolic = await propose("alias")
  assert.deepEqual([symbolic.commit, symbolic.trackingNote, symbolic.track], [alias, note("alias"), true])
  assert.equal(git("symbolic-ref", "refs/remotes/origin/alias"), "refs/heads/main")
  assert.equal(git("rev-parse", "main"), main)

  // A stale ref occupies the directory: origin renamed topic to topic/new.
  const renamed = publish("topic")
  git("fetch", "-q", "origin", "refs/heads/topic")
  atOrigin("branch", "-m", "topic", "topic/new")
  const nested = await propose("topic/new")
  assert.deepEqual([nested.commit, nested.trackingNote], [renamed, note("topic/new")])
  assert.equal(git("rev-parse", "refs/remotes/origin/topic"), renamed)
  await create(nested, "topic-new")
  assertCheckout("topic/new", "topic-new", renamed)
  assert.deepEqual(pullsFrom("topic/new"), ["origin", "refs/heads/topic/new"])

  // Another fetch stores something else meanwhile.
  const raced = publish("raced")
  beforeFetch(`git -C "$TMPDIR/atlas/.bare" update-ref refs/remotes/origin/raced ${main}`)
  const moved = await propose("raced")
  assert.deepEqual([moved.commit, moved.trackingNote], [raced, note("raced")])
  assert.equal(git("rev-parse", "refs/remotes/origin/raced"), main)
})

test("a custom tracking namespace is used for the fetched tip", async (t) => {
  const { git, connect, publish, propose, create, upstream } = atlas(t)
  connect()
  git("config", "remote.origin.fetch", "+refs/heads/*:refs/remotes/alternate/*")
  const tip = publish("topic")
  const proposal = await propose("topic")
  assert.deepEqual([proposal.commit, proposal.trackingNote], [tip, ""])
  assert.equal(git("for-each-ref", "--format=%(refname) %(objectname)", "refs/remotes"), `refs/remotes/alternate/topic ${tip}`)
  await create(proposal, "topic")
  assert.equal(upstream("topic"), "refs/remotes/alternate/topic")
})

test("an unreachable origin decides nothing: Retry asks again and takes the tip it has then", async (t) => {
  const { git, connect, publish, origin, propose, registry, assertNoBranch, assertNoLeftovers } = atlas(t)
  connect()
  const cached = publish("topic")
  git("fetch", "-q", "origin")
  const fresh = publish("topic", {}, cached)
  const before = registry()
  origin.mode("fail")
  for (const attempt of [2, 3]) {
    await assert.rejects(propose("topic"), (error) => {
      // Git's own explanation could contain a URL with credentials.
      assert.equal((error as Error).cause, undefined)
      return refusal(OriginCheckFailed, "Couldn't check origin for topic. The remote branch may exist or may have changed " +
        "since the last fetch.")(error)
    })
    assert.equal(origin.contacts().length, attempt)
  }
  assert.equal(git("rev-parse", "refs/remotes/origin/topic"), cached)
  origin.mode("serve")
  assert.equal((await propose("topic")).commit, fresh)
  assertNoBranch("topic")
  assertNoLeftovers()
  assert.equal(registry(), before)
})

test("a stalled origin is given up after the time limit, whether it stalls at the check or at the fetch", async (t) => {
  const { scratch, connect, publish, origin, beforeFetch, propose, assertNoLeftovers } = atlas(t)
  connect()
  publish("topic")
  const stalled = async (contact: () => number | undefined | false, ms: number, opts = {}) => {
    const expire = timeLimit(t, ms)
    const check = assert.rejects(propose("topic", opts), refusal(OriginCheckFailed, /^Couldn't check origin for topic/))
    const transport = await waitFor("a stalled contact", contact)
    expire()
    await check
    await waitFor("the transport's end", () => !isRunning(transport))
  }
  origin.mode("hold")
  await stalled(() => origin.held(), 10_000)
  beforeFetch(`echo $$ >"$TMPDIR/fetching"; exec sleep 60`)
  await stalled(() => fetching(scratch), 70_000, { timeoutMs: 70_000 })
  assertNoLeftovers()
})

test("cancelling the check kills it, rejects with the reason and leaves nothing behind", async (t) => {
  const { scratch, git, connect, publish, beforeFetch, propose, assertNoLeftovers } = atlas(t)
  connect()
  publish("topic")
  beforeFetch(`echo $$ >"$TMPDIR/fetching"; exec sleep 60`)
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const check = assert.rejects(propose("topic", { timeoutMs: NEVER_MS, signal: cancel.signal }), (error) => error === reason)
  const transport = await waitFor("the fetch", () => fetching(scratch))
  cancel.abort(reason)
  await waitFor("the fetch's end", () => !isRunning(transport))
  await check
  assert.equal(git("for-each-ref", "refs/remotes"), "")
  assertNoLeftovers()
})

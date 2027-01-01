// The refresh of a clone's branches (src/git/origin.ts) from a local bare repository in GitHub's place.
// Covers B29: without pruning, its time limit, "last known" refs and notice after a failure, order. It runs no hook of
// this machine.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import { TRACKING_NOTE } from "../../src/git/branches.ts"
import type { BranchRow } from "../../src/git/branches.ts"
import { listClonedBranches } from "../../src/git/origin.ts"
import { ScratchGit, isRunning, waitFor } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"
import { refusal } from "../support/refusal.ts"
import { NEVER_MS, SHOWN, timeLimit, published, publisher, recordRefHooks, assertHooksWork } from "../support/origin.ts"

const ID = "acme/widget"
const SSH = "git@github.com:acme/widget.git"

const onGitHub = ScratchGit.template((scratch) => {
  const at = published(scratch)
  return { ...at, origin: scratch.hostedOrigin(at.originPath, SSH) }
})

/** Container "widget", cloned from acme/widget on "GitHub". */
function widget(t: Cleanup) {
  const at = publisher(t, onGitHub(t))
  const clone = () => at.scratch.clonedContainer("widget", SSH)
  const source = at.scratch.path("widget")
  return { ...at, clone, source,
    git: (...args: string[]) => at.scratch.git("-C", source, ...args).trim(),
    list: (opts: { timeoutMs?: number; signal?: AbortSignal } = {}) => listClonedBranches(source, ID, { ...SHOWN, ...opts }) }
}

function details(rows: BranchRow[]): Record<string, string> {
  return Object.fromEntries(rows.map((row) => [row.name, row.detail]))
}

test("the refresh adds and moves origin's branches, and keeps deleted ones, local work and the configuration", async (t) => {
  const { scratch, main, origin, clone, source, git, list, publish, atOrigin } = widget(t)
  publish("moves")
  publish("deleted")
  const bare = clone()
  git("fetch", "-q", "origin")
  git("update-ref", "-d", "refs/heads/moves")   // a bare clone has local branches for all of origin's
  git("update-ref", "-d", "refs/heads/deleted")
  git("branch", "local-work", main)
  const kept = git("rev-parse", "refs/remotes/origin/deleted")
  scratch.configureGlobally("fetch.prune", "true")
  git("config", "remote.origin.fetch", "+refs/heads/main:refs/heads/mirrored")
  const config = readFileSync(join(bare, "config"))
  atOrigin("update-ref", "-d", "refs/heads/deleted")
  const added = publish("added")
  atOrigin("tag", "unwanted", added)
  const moved = publish("moves", {}, atOrigin("rev-parse", "moves"))
  const contacts = origin.contacts().length

  const { identity, notice, rows } = await list()
  assert.deepEqual([identity, notice], [ID, ""])
  assert.deepEqual(rows.map((row) => [row.name, row.kind, row.tip]), [
    ["main", "local", main], ["moves", "remote", moved], ["added", "remote", added], ["deleted", "remote", kept],
    ["local-work", "local", main],
  ])
  assert.deepEqual(details(rows), {
    "main": "Default branch · origin/main",   // unchanged, and still confirmed by this refresh
    "moves": "origin/moves · Create local tracking branch",
    "added": "origin/added · Create local tracking branch",
    "deleted": "Last known (cached) origin/deleted · Create local tracking branch",
    "local-work": "Local branch",
  })
  assert.deepEqual(rows.map((row) => row.trackingNote), ["", TRACKING_NOTE, TRACKING_NOTE, TRACKING_NOTE, ""])
  assert.equal(rows[1]!.path, join(source, "moves"))
  assert.equal(rows[0]!.sessionName, "Desk · main")
  assert.deepEqual(readFileSync(join(bare, "config")), config)
  assert.equal(git("for-each-ref", "refs/heads/mirrored", "refs/tags"), "")
  assert.equal(origin.contacts().length, contacts + 1)
})

test("a refresh that changes refs runs no hook", async (t) => {
  const { scratch, clone, git, list, publish } = widget(t)
  const bare = clone()
  git("fetch", "-q", "origin")
  const moved = publish("main")
  const added = publish("added")
  const hooked = recordRefHooks(scratch, bare)
  assert.equal((await list()).notice, "")
  assert.deepEqual([git("rev-parse", "origin/main"), git("rev-parse", "origin/added")], [moved, added])
  assertHooksWork(scratch, bare, hooked)
})

test("a refused refresh says why and offers what was fetched before", async (t) => {
  const { origin, clone, git, list, publish } = widget(t)
  clone()
  const cached = publish("topic")
  git("fetch", "-q", "origin")
  publish("topic", {}, cached)
  origin.mode("fail")
  const { notice, rows } = await list()
  assert.match(notice, /^Fetch from origin failed: fixture authentication refused\n/)
  assert.match(notice, /[^.]\. Showing local branches and last known \(cached\) origin refs\.$/)
  assert.deepEqual(details(rows), {
    main: "Default branch · Last known (cached) origin/main",
    topic: "Last known (cached) origin/topic · Create local tracking branch",
  })
  assert.equal(rows[1]!.tip, cached)
})

test("a stalled refresh is killed after 10 seconds", async (t) => {
  const { origin, clone, list } = widget(t)
  clone()
  const expire = timeLimit(t, 10_000)
  origin.mode("hold")
  const listing = list()
  const transport = await waitFor("a held refresh", () => origin.held())
  expire()
  const { notice, rows } = await listing
  assert.equal(notice, "Fetch from origin failed: Git timed out after 10 seconds. " +
    "Showing local branches and last known (cached) origin refs.")
  assert.deepEqual(rows.map((row) => [row.name, row.choice.action]), [["main", "create"]])
  await waitFor("the transport's end", () => !isRunning(transport))
})

test("cancelling the refresh kills it and rejects with the reason", async (t) => {
  const { origin, clone, list } = widget(t)
  clone()
  origin.mode("hold")
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const listing = assert.rejects(list({ timeoutMs: NEVER_MS, signal: cancel.signal }), (error) => error === reason)
  const transport = await waitFor("a held refresh", () => origin.held())
  cancel.abort(reason)
  await waitFor("the transport's end", () => !isRunning(transport))
  await listing
})

test("a Git without fetch --porcelain falls back to the cached branches", async (t) => {
  const { scratch, clone, list } = widget(t)
  clone()
  scratch.interceptGit(`case " $* " in *' --porcelain '*' origin '*) echo "error: unknown option \\\`porcelain'" >&2; exit 129;; esac
exec "$real_git" "$@"`)
  const { notice, rows } = await list()
  assert.match(notice, /^Fetch from origin failed: error: unknown option `porcelain'\. Showing/)
  assert.deepEqual(rows.map((row) => row.name), ["main"])
})

test("a repository without usable branches says so, after a failed refresh too", async (t) => {
  const { origin, atOrigin, clone, source, list } = widget(t)
  atOrigin("update-ref", "-d", "refs/heads/main")
  clone()
  assert.deepEqual(await list(), { container: source, relative: ".", identity: ID, notice: "No usable branch refs.", rows: [] })
  origin.mode("fail")
  assert.match((await list()).notice, /^Fetch from origin failed: .* origin refs\. No usable branch refs\.$/s)
})

test("a repository of another origin is refused without contacting it", async (t) => {
  const { origin, clone, source, git } = widget(t)
  clone()
  const contacts = origin.contacts().length
  await assert.rejects(listClonedBranches(source, "acme/other", SHOWN), refusal(Refusal, /identifies acme\/widget/))
  git("config", "--unset", "remote.origin.url")
  await assert.rejects(listClonedBranches(source, ID, SHOWN), refusal(Refusal, /^Couldn't verify the GitHub origin/))
  assert.equal(origin.contacts().length, contacts)
})

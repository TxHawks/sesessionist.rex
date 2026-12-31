// Origin's branches (src/git/origin.ts) against scratch repositories whose origin is a local bare repository.
// Covers B29 (refresh without pruning, its time limit, "last known" refs and notice after a failure, order, the
// sole usable branch) and B40 (a typed name: local branch, origin's fresh tip with tracking, or a local start;
// Retry and Continue offline; creation at the confirmed commit), with B31's refusals and B41's ref safety for
// named branches. No contact with origin runs a hook of this machine (B29, B40). Screens and sessions belong to W6a and
// W6b. Every contact goes through a local transport that logs it, and Git is allowed no protocol but those and files.
import { test } from "node:test"
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import {
  chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync,
} from "node:fs"
import { join, relative } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import {
  ChildNameConflict, PreflightRefused, TRACKING_NOTE, listLocalBranches, soleUsableRow,
} from "../../src/git/branches.ts"
import type { BranchRow } from "../../src/git/branches.ts"
import { OriginCheckFailed, createNamedCheckout, listClonedBranches, previewNamedBranch } from "../../src/git/origin.ts"
import type { NewBranch } from "../../src/git/origin.ts"
import { ScratchGit, isRunning, waitFor } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"

const ID = "acme/widget"
const SSH = "git@github.com:acme/widget.git"
const ADDRESS = "https://fixture.invalid/acme/atlas.git"
const NEVER_MS = 600_000   // longer than any wait here, so that only a cancel can end a contact
const SHOWN = { baseName: "Desk", roots: new Map<string, string>() }

/** Let the only pending time limit of ms pass at will: by calling the returned function, not by waiting. */
function timeLimit(t: TestContext, ms: number): () => void {
  const pending = new Map<NodeJS.Timeout, () => void>()
  const real = { setTimeout, clearTimeout }
  const mocks = [
    t.mock.method(globalThis, "setTimeout", (run: () => void, delay: number) => {
      const timer = real.setTimeout(run, delay)
      if (delay === ms) pending.set(timer, run)
      return timer
    }),
    t.mock.method(globalThis, "clearTimeout", (timer: NodeJS.Timeout) => {
      pending.delete(timer)
      real.clearTimeout(timer)
    }),
  ]
  return () => {
    for (const { mock } of mocks) mock.restore()
    assert.equal(pending.size, 1, `time limits of ${ms} ms`)
    for (const run of pending.values()) run()
  }
}

function refusal(type: typeof Refusal, message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof type, String(error))
    if (typeof message === "string") assert.equal(error.message, message)
    else assert.match(error.message, message)
    return true
  }
}

/** A refusal that no screen offers to correct or retry. */
function final(message: string | RegExp) {
  return (error: unknown) => {
    for (const type of [ChildNameConflict, PreflightRefused, OriginCheckFailed]) assert.ok(!(error instanceof type), String(error))
    return refusal(Refusal, message)(error)
  }
}

/** A scratch tree with a repository "seed" and its bare copy "origin.git", both with one commit on main. */
function published(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.install(t)
  let clock = 1_700_000_000
  const commit = (checkout: string, files: Record<string, string> = {}) => {
    scratch.env.GIT_COMMITTER_DATE = `${clock += 60} +0000`
    return scratch.commit(checkout, "fixture " + clock, files)
  }
  const seed = scratch.init("seed")
  const main = commit(seed, { readme: "default" })
  const originPath = scratch.path("origin.git")
  scratch.git("clone", "-q", "--bare", "--", seed, originPath)
  /** Put a new commit with files, on top of start, on origin's branch; returns the commit. */
  const publish = (branch: string, files: Record<string, string> = {}, start = main) => {
    scratch.git("-C", seed, "checkout", "-q", "--detach", start)
    const tip = commit(seed, files)
    scratch.git("-C", seed, "push", "-q", originPath, `+HEAD:refs/heads/${branch}`)
    return tip
  }
  return { scratch, main, originPath, commit, publish, atOrigin: (...args: string[]) => scratch.git("-C", originPath, ...args).trim() }
}

// --- Clone repo's branches (B29) ---

/** Container "widget", cloned from acme/widget on "GitHub". */
function widget(t: Cleanup) {
  const at = published(t)
  const origin = at.scratch.hostedOrigin(at.originPath, SSH)
  const clone = () => at.scratch.clonedContainer("widget", SSH)
  const source = at.scratch.path("widget")
  return { ...at, origin, clone, source,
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

/** Hooks, a file and a configured one, that would record the ref changes of the repository; returns a reader. */
function recordRefHooks(scratch: ScratchGit, bare: string): () => string[] {
  const record = (name: string) => `[ "$1" != committed ] || sed "s|^|${name} |" >>"$TMPDIR/hooked"`
  scratch.write(bare, { "hooks/reference-transaction": `#!/bin/sh\n${record("file")}\n` })
  chmodSync(join(bare, "hooks/reference-transaction"), 0o755)
  scratch.command("configured-hook", `#!/bin/sh\n${record("configured")}\n`)
  scratch.configureGlobally("hook.fixture.event", "reference-transaction")
  scratch.configureGlobally("hook.fixture.command", "configured-hook")
  const hooked = scratch.path("hooked")
  return () => existsSync(hooked) ? readFileSync(hooked, "utf8").split("\n").filter(Boolean) : []
}

/** recordRefHooks' hooks haven't run, though they do on an ordinary fetch. (Older versions have no configured ones.) */
function assertHooksWork(scratch: ScratchGit, bare: string, hooked: () => string[]): void {
  assert.deepEqual(hooked(), [])
  scratch.git("-C", bare, "fetch", "-q", "origin", "+refs/heads/*:refs/remotes/control/*")
  const seen = new Set(hooked().map((line) => line.split(" ")[0]))
  assert.ok(seen.has("file"), "the hook works on a fetch")
  assert.equal(seen.has("configured"), /^hook\..*\.event$/m.test(scratch.git("help", "-c")))
}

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
  assert.equal(soleUsableRow(notice, rows), undefined)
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

test("the sole usable branch is known after a refresh", async (t) => {
  const { clone, list, publish } = widget(t)
  clone()
  const only = await list()
  assert.equal(soleUsableRow(only.notice, only.rows)?.name, "main")
  publish("second")
  const both = await list()
  assert.equal(soleUsableRow(both.notice, both.rows), undefined)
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

// --- Named branches (B40) ---

/**
 * Bare container "atlas" with checkout "original" of main and an unfinished edit in it. `connect` makes a copy of
 * its main, "origin.git", its origin, with the usual fetch configuration.
 */
function atlas(t: Cleanup) {
  const at = published(t)
  const { scratch, main, originPath } = at
  const bare = scratch.bareContainer("atlas")
  const source = scratch.path("atlas")
  const git = (...args: string[]) => scratch.git("-C", bare, ...args).trim()
  git("fetch", "-q", originPath, "main")
  const original = scratch.addCheckout(bare, "atlas/original", "main", { start: main })
  writeFileSync(join(original, "readme"), "unfinished edits")
  const origin = scratch.hostedOrigin(originPath, ADDRESS)
  const identityOf = async (from: string) => (await listLocalBranches(from, SHOWN)).identity
  const registry = () => git("worktree", "list", "--porcelain")

  return {
    ...at, bare, source, git, original, origin, identityOf, registry,
    connect: (url = ADDRESS) => { git("remote", "add", "origin", url) },
    /**
     * Make origin a transport that runs script (sh) before serving each contact but the first. Git asks origin
     * for its branches first and fetches second. The script finds the scratch root at $TMPDIR.
     */
    beforeFetch: (script: string) => {
      scratch.command("fixture-race", `#!/bin/sh
unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE
if ! mkdir "$TMPDIR/first-contact" 2>/dev/null; then
${script}
fi
exec git upload-pack "$TMPDIR/origin.git"
`)
      git("config", "remote.origin.url", "ext::fixture-race")
    },
    /** Checkout "feature", outside the container, with a commit that has apps/cli, and an unfinished edit there. */
    feature: () => {
      const checkout = scratch.addCheckout(bare, "feature", "feature", { start: main })
      const tip = at.commit(checkout, { "apps/cli/tool": "committed work" })
      writeFileSync(join(checkout, "apps/cli/tool"), "unfinished edits")
      return { checkout, tip, component: join(checkout, "apps/cli"), assertUnchanged: () => {
        assert.equal(scratch.git("-C", checkout, "rev-parse", "HEAD").trim(), tip)
        assert.equal(readFileSync(join(checkout, "apps/cli/tool"), "utf8"), "unfinished edits")
      } }
    },
    /** The proposal for a new branch. */
    propose: async (name: string, opts: { from?: string; offline?: boolean; timeoutMs?: number; signal?: AbortSignal } = {}) => {
      const { from = source, ...rest } = opts
      const named = await previewNamedBranch(from, name, { ...SHOWN, ...rest, identity: await identityOf(from) })
      assert.ok(named.kind === "new", `${name} is listed`)
      return named.proposal
    },
    create: async (proposal: NewBranch, child: string, from = source) =>
      createNamedCheckout(from, await identityOf(from), proposal, child),
    /** Checkout child of the container is on branch at commit, clean, and the original one is untouched. */
    assertCheckout: (branch: string, child: string, commit: string) => {
      const checkout = join(source, child)
      const there = (...args: string[]) => scratch.git("-C", checkout, ...args).trim()
      assert.deepEqual([there("symbolic-ref", "HEAD"), there("rev-parse", "HEAD"), there("status", "--porcelain")],
        [`refs/heads/${branch}`, commit, ""])
      assert.match(registry(), new RegExp(`^worktree ${checkout}$`, "m"))
      assert.equal(scratch.git("-C", original, "rev-parse", "HEAD").trim(), main)
      assert.equal(readFileSync(join(original, "readme"), "utf8"), "unfinished edits")
    },
    assertNoBranch: (name: string) => {
      assert.equal(git("for-each-ref", "refs/heads/" + name), "")
      assert.equal(existsSync(join(source, name.replaceAll("/", "-"))), false)
    },
    /** What plain Git takes for the branch's upstream, empty if nothing. */
    upstream: (branch: string) => git("for-each-ref", "--format=%(upstream)", "refs/heads/" + branch),
    pullsFrom: (branch: string) => ["remote", "merge"].map((key) => git("config", "--default", "", "--get", `branch.${branch}.${key}`)),
    /** Nothing is left of the private Git directories that fetches ran in. */
    assertNoLeftovers: () => {
      assert.deepEqual(readdirSync(scratch.root).filter((name) => name.startsWith("rex-")), [])
    },
  }
}

/** The process ID that a beforeFetch script has left in "fetching". */
function fetching(scratch: ScratchGit): number | false {
  const path = scratch.path("fetching")
  return existsSync(path) && (Number(readFileSync(path, "utf8")) || false)
}

/** Remove an object, as if a partial clone hadn't fetched it. */
function forget(bare: string, object: string): void {
  unlinkSync(join(bare, "objects", object.slice(0, 2), object.slice(2)))
}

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

// --- Continue offline ---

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
  scratch.env.GIT_SSH_COMMAND = scratch.command("fixture-ssh", '#!/bin/sh\nexec git upload-pack "$TMPDIR/origin.git"\n')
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
  const { scratch, main, bare, source, git, publish, originPath, propose, create, registry } = atlas(t)
  const proposal = await propose("topic")
  const other = publish("other")
  git("fetch", "-q", originPath, "other")

  // A dangling symbolic ref: `worktree add -b` would create its target.
  git("symbolic-ref", "refs/heads/topic", "refs/heads/somebody-else")
  const before = registry()
  await assert.rejects(create(proposal, "topic"), final(/^(?:fatal|error): /))
  assert.equal(git("symbolic-ref", "refs/heads/topic"), "refs/heads/somebody-else")
  assert.equal(git("for-each-ref", "refs/heads/somebody-else"), "")
  git("symbolic-ref", "--delete", "refs/heads/topic")

  // A branch elsewhere, or at the very same commit.
  for (const commit of [other, main]) {
    git("update-ref", "refs/heads/topic", commit)
    await assert.rejects(create(proposal, "topic"), final(/^(?:fatal|error): /))
    assert.equal(git("rev-parse", "refs/heads/topic"), commit)
  }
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

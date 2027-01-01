// Branch listing and ref helpers (src/git/branches.ts) against scratch repositories.
// Covers B29's rows (default branch first, then newest; local and cached origin branches merged; the sole usable
// branch), B30 (use, switch, create or explain), B31 (slash names hyphenated, reserved and occupied directory
// names), B39 (local listing without contacting origin) and B41 (locked ref changes, also when cancelled or stalled).
import { test } from "node:test"
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import {
  appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync,
  unlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Refusal, gitChecked } from "../../src/git/run.ts"
import {
  ChildNameConflict, RefChanged, RefUnconfirmed, TRACKING_NOTE, branchRows, creationRow, exactRef, fetchSpecs,
  listLocalBranches, localRepository, localWriteOptions, mapRef, noHooks, originMapping, soleUsableRow, unusedChild,
  withLockedRef,
} from "../../src/git/branches.ts"
import type { BranchRow } from "../../src/git/branches.ts"
import { ScratchGit, isRunning, kill, waitFor } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"

const ADDRESS = "git@github.com:acme/widget.git"
const NONE: ReadonlyMap<string, string> = new Map()

/**
 * Bare container "atlas", whose only branch fix/picker has one commit with readme and apps/cli. Its origin
 * refuses, but logs, every contact.
 */
function atlas(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.install(t)
  const seed = scratch.init("seed")
  const tip = scratch.commit(seed, "local start", { readme: "local branch contents", "apps/cli/main": "tracked" })
  const bare = scratch.bareContainer("atlas")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/fix/picker")
  const origin = scratch.hostedOrigin(seed, ADDRESS)
  origin.mode("fail")
  scratch.git("-C", bare, "config", "remote.origin.url", ADDRESS)
  const source = scratch.path("atlas")
  const git = (...args: string[]) => scratch.git("-C", bare, ...args).trim()
  return { scratch, seed, tip, bare, source, origin, git }
}

function refusal(type: typeof Refusal, message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof type, String(error))
    if (typeof message === "string") assert.equal(error.message, message)
    else assert.match(error.message, message)
    return true
  }
}

function list(source: string, roots = NONE, identity?: string) {
  return listLocalBranches(source, { baseName: "Desk", roots, ...(identity === undefined ? {} : { identity }) })
}

/** Clone repo's rows, from what is cached. */
function cloneRows(at: { source: string; bare: string }, fresh?: ReadonlySet<string>) {
  return branchRows({ container: at.source, common: at.bare, scope: "clone", identity: "acme/widget", baseName: "Desk",
    roots: NONE, ...(fresh ? { fresh } : {}) })
}

function named(rows: BranchRow[], name: string): BranchRow {
  const row = rows.find((candidate) => candidate.name === name)
  assert.ok(row, `no row for ${name}`)
  return row
}

// --- Rows ---

test("a local list has the default branch first, then the newest, then names in order, without contacting origin", async (t) => {
  const { scratch, seed, bare, source, origin, git } = atlas(t)
  git("config", "remote.origin.promisor", "true")
  for (const [name, age] of [["old", 1], ["b-same", 2], ["a-same", 2], ["😀", 2], ["～", 2], ["new", 3], ["main", 0]] as const) {
    scratch.env.GIT_COMMITTER_DATE = `${2_000_000_000 + age} +0000`
    scratch.commit(seed, name)
    scratch.git("-C", seed, "push", "-q", bare, `HEAD:refs/heads/${name}`)
  }
  git("update-ref", "refs/remotes/origin/elsewhere", "main")
  const { rows, notice, container, relative } = await list(source)
  assert.deepEqual([container, relative], [source, "."])
  assert.deepEqual(rows.map((row) => row.name), ["main", "new", "a-same", "b-same", "～", "😀", "old", "fix/picker"])
  assert.equal(notice, "")
  const main = rows[0]!
  assert.deepEqual([main.detail, main.kind, main.tip], ["Default branch · Local branch", "local", git("rev-parse", "main")])
  assert.deepEqual(rows.slice(4, 6).map((row) => [row.date, row.subject]), [[2_000_000_002, "～"], [2_000_000_002, "😀"]])
  assert.deepEqual(rows.at(-1), {
    name: "fix/picker", kind: "local", path: join(source, "fix-picker"), target: join(source, "fix-picker"),
    tip: git("rev-parse", "fix/picker"), date: Number(git("log", "-1", "--format=%ct", "fix/picker")),
    subject: git("log", "-1", "--format=%s", "fix/picker"), detail: "Local branch", trackingNote: "", sessionName: "Desk · fix-picker",
    choice: { action: "create", label: "Create worktree…" },
  })
  assert.deepEqual(origin.contacts(), [])
})

test("a repository without local branches lists none and says so", async (t) => {
  const { source, git } = atlas(t)
  git("update-ref", "refs/remotes/origin/topic", "fix/picker")
  git("update-ref", "-d", "refs/heads/fix/picker")
  const { rows, notice } = await list(source)
  assert.deepEqual([rows, notice], [[], "No existing local branches."])
})

test("clone rows merge local and cached origin branches, and origin's HEAD names the default branch", async (t) => {
  const { scratch, seed, tip, bare, source, git } = atlas(t)
  git("config", "remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*")
  git("branch", "same", tip)
  git("branch", "ours", tip)
  const newer = scratch.commit(seed, "newer")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/remotes/origin/ours", "HEAD:refs/remotes/origin/feature/x")
  git("update-ref", "refs/remotes/origin/same", tip)
  git("symbolic-ref", "HEAD", "refs/heads/ours")
  git("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/same")

  const rows = await cloneRows({ source, bare }, new Set(["refs/remotes/origin/same", "refs/remotes/origin/feature/x"]))
  assert.equal(rows[0]!.name, "same", "origin/HEAD, not the bare repository's HEAD, and no row of its own")
  assert.deepEqual(Object.fromEntries(rows.map((row) => [row.name, row.detail])), {
    same: "Default branch · origin/same",
    "feature/x": "origin/feature/x · Create local tracking branch",
    "fix/picker": "Local branch",
    ours: "Local tip differs from Last known (cached) origin/ours; keeping local branch as-is",
  })
  assert.equal(named(rows, "ours").tip, tip, "a diverged local branch wins")
  const remote = named(rows, "feature/x")
  assert.deepEqual([remote.kind, remote.tip, remote.path, remote.trackingNote, remote.choice.action],
    ["remote", newer, join(source, "feature-x"), "", "create"])
})

test("an origin-only branch that origin's fetch configuration doesn't map there carries a tracking note", async (t) => {
  const { bare, source, git } = atlas(t)
  git("update-ref", "refs/remotes/origin/topic", "fix/picker")
  for (const specs of [[], ["+refs/heads/*:refs/remotes/other/*"], ["+refs/heads/*:refs/remotes/origin/*", "^refs/heads/topic"]]) {
    for (const spec of specs) git("config", "--add", "remote.origin.fetch", spec)
    const rows = await cloneRows({ source, bare })
    assert.equal(named(rows, "topic").trackingNote, TRACKING_NOTE, String(specs))
    assert.equal(named(rows, "fix/picker").trackingNote, "", "a local branch keeps its own configuration")
    if (specs.length > 0) git("config", "--unset-all", "remote.origin.fetch")
  }
})

test("an origin-only branch whose local ref can't be stored beside existing ones is unavailable", async (t) => {
  const { bare, source, git } = atlas(t)
  for (const name of ["deep/er/two", "deep/er/one"]) git("branch", name, "fix/picker")
  for (const name of ["fix/picker/more", "deep", "fix/other"]) git("update-ref", `refs/remotes/origin/${name}`, "fix/picker")
  const rows = await cloneRows({ source, bare })
  for (const [name, holder] of [["fix/picker/more", "fix/picker"], ["deep", "deep/er/one"]] as const) {
    const row = named(rows, name)
    assert.equal(row.choice.action, "unavailable", name)
    assert.match(row.detail, new RegExp(`Local branch name conflicts with ${holder}$`))
  }
  assert.equal(named(rows, "fix/other").choice.action, "create")
})

test("refs that aren't independent, usable branches are explained and can't be created", async (t) => {
  const { bare, source, git } = atlas(t)
  git("symbolic-ref", "refs/heads/alias", "refs/heads/fix/picker")
  writeFileSync(join(bare, "refs/heads/blob"), git("rev-parse", "fix/picker:readme") + "\n")
  git("update-ref", "refs/heads/HEAD", "fix/picker")
  git("update-ref", "refs/heads/-f", "fix/picker")
  const { rows } = await list(source)
  for (const [name, reason] of [["alias", "Symbolic ref, not an independent branch."],
    ["blob", "Ref does not point to a commit."], ["HEAD", "Not a usable checkout branch name."],
    ["-f", "Not a usable checkout branch name."]] as const) {
    assert.deepEqual(named(rows, name).choice, {
      action: "unavailable", label: `Unavailable: Local branch · ${reason}`,
      explanation: `Unavailable: ${join(source, name)}\nLocal branch · ${reason}`,
    })
    await assert.rejects(creationRow({ container: source, common: bare, scope: "local" }, name),
      refusal(Refusal, `Cannot create this checkout: Local branch · ${reason} · ${join(source, name)}`))
  }
  assert.equal(named(rows, "fix/picker").choice.action, "create")
})

test("a branch name that isn't UTF-8 is listed but can't be created", async (t) => {
  const { scratch, bare, source, tip } = atlas(t)
  // File systems may refuse such a loose ref; packed-refs doesn't.
  writeFileSync(join(bare, "packed-refs"), Buffer.concat([Buffer.from(`${tip} refs/heads/caf`), Buffer.from([0xe9, 0x0a])]))
  assert.match(scratch.git("-C", bare, "for-each-ref"), /caf/)
  const row = (await list(source)).rows.find((candidate) => candidate.name.startsWith("caf"))
  assert.equal(row?.choice.action, "unavailable")
  assert.match(row!.detail, /not valid UTF-8/)
})

test("an occupied or reserved directory name is noted and stays creatable under another name", async (t) => {
  const { scratch, source, git } = atlas(t)
  mkdirSync(join(source, "fix-picker"))
  const occupied = named((await list(source)).rows, "fix/picker")
  assert.equal(occupied.choice.action, "create")
  assert.equal(occupied.detail, `Local branch · Path already exists: ${join(source, "fix-picker")}; edit the directory name`)

  const direct = scratch.path("direct.git")
  scratch.git("clone", "-q", "--bare", scratch.path("atlas/.bare"), direct)
  scratch.git("-C", direct, "branch", "worktrees", git("rev-parse", "fix/picker"))
  const reserved = named((await list(direct)).rows, "worktrees")
  assert.deepEqual([reserved.path, reserved.choice.action], [join(direct, "worktrees"), "create"])
  assert.match(reserved.detail, /Directory name reserved for Git: worktrees; edit the directory name$/)
})

test("an existing checkout, even outside the container, is used at the source's component", async (t) => {
  const { scratch, tip, source, git } = atlas(t)
  const working = scratch.addCheckout("atlas/.bare", "external checkout", "working", { start: tip })
  const review = scratch.path("custom name")
  git("worktree", "add", "-q", review, "fix/picker")
  const from = join(working, "apps/cli")
  const target = join(review, "apps/cli")

  const listing = await list(from)
  const row = named(listing.rows, "fix/picker")
  assert.deepEqual([row.path, row.target, row.choice, row.sessionName],
    [review, target, { action: "launch", label: "Use existing worktree" }, "Desk · custom name"])
  assert.equal(row.detail, "Local branch · has a worktree")
  assert.deepEqual({ ...row.snapshot, identity: "" },
    { path: review, target, identity: "", branch: "fix/picker", localRepository: listing.identity })

  // A running session matches by its root, not by its checkout or branch.
  const atRoot = await list(from, new Map([["root", review]]))
  assert.equal(named(atRoot.rows, "fix/picker").choice.action, "launch")
  const running = named((await list(from, new Map([["root", review], ["component", target]]))).rows, "fix/picker")
  assert.deepEqual(running.choice, { action: "switch", label: "Running → Switch", sessionId: "component" })
  assert.equal(running.snapshot?.target, target)

  rmSync(join(review, "apps"), { recursive: true })
  const missing = named((await list(from)).rows, "fix/picker")
  assert.deepEqual([missing.choice.label, missing.snapshot], [`Unavailable: Directory not found: ${target}`, undefined])
  assert.equal(named((await list(source)).rows, "fix/picker").choice.action, "launch", "the checkout itself is fine")
})

test("a stale registration keeps its branch unavailable", async (t) => {
  const { scratch, source, git } = atlas(t)
  const outside = scratch.path("outside")
  git("worktree", "add", "-q", outside, "fix/picker")
  renameSync(outside, scratch.path("moved"))
  const row = named((await list(source)).rows, "fix/picker")
  assert.deepEqual([row.choice.action, row.path], ["unavailable", outside])
  assert.match(row.detail, /Stale: /)
})

test("several checkouts of one branch are not chosen between, but Clone repo prefers a usable one", async (t) => {
  const { scratch, bare, source, git } = atlas(t)
  const [one, two] = [scratch.path("one"), scratch.path("two")]
  for (const path of [one, two]) git("worktree", "add", "-q", "--force", path, "fix/picker")
  const row = named((await list(source)).rows, "fix/picker")
  assert.equal(row.choice.action, "unavailable")
  assert.match(row.detail, /Multiple checkouts are registered on this branch\. Choose a checkout by path instead\.$/)
  rmSync(one, { recursive: true })
  const cloned = named(await cloneRows({ source, bare }), "fix/picker")
  assert.deepEqual([cloned.path, cloned.choice.action, cloned.snapshot?.cloneRepository], [two, "launch", "acme/widget"])
})

test("an origin branch whose local name is an unborn checkout is unavailable", async (t) => {
  const { scratch, bare, source, git } = atlas(t)
  git("update-ref", "refs/remotes/origin/topic", "fix/picker")
  scratch.addCheckout(bare, "unborn", "topic")
  const row = named(await cloneRows({ source, bare }), "topic")
  assert.equal(row.choice.action, "unavailable")
  assert.match(row.detail, /Branch already has an unborn checkout$/)
})

test("the sole usable branch is taken only without a notice or a tracking note", async (t) => {
  const { bare, source, git } = atlas(t)
  git("symbolic-ref", "refs/heads/alias", "refs/heads/fix/picker")
  const rows = await cloneRows({ source, bare })
  assert.equal(rows.length, 2)
  assert.equal(soleUsableRow("", rows)?.name, "fix/picker")
  assert.equal(soleUsableRow("Fetch from origin failed.", rows), undefined)
  git("branch", "second", "fix/picker")
  assert.equal(soleUsableRow("", await cloneRows({ source, bare })), undefined)
  git("update-ref", "refs/remotes/origin/only", "fix/picker")
  for (const name of ["alias", "second", "fix/picker"]) git("update-ref", "--no-deref", "-d", `refs/heads/${name}`)
  const [only, ...others] = await cloneRows({ source, bare })
  assert.deepEqual([only!.name, only!.trackingNote, others], ["only", TRACKING_NOTE, []])
  assert.equal(soleUsableRow("", [only!]), undefined)
})

// --- The repository ---

test("new checkouts go into the container of the source's repository, whichever part of it is the source", async (t) => {
  const { scratch, tip, bare, source } = atlas(t)
  const working = scratch.addCheckout(bare, "external checkout", "working", { start: tip })
  const nested = join(working, "apps/cli")
  for (const [from, checkout, relative] of [[source, undefined, "."], [bare, undefined, "."], [working, working, "."],
    [nested, working, "apps/cli"]] as const) {
    const found = await localRepository(from)
    assert.deepEqual([found.container, found.common, found.selectedCheckout, found.relative], [source, bare, checkout, relative])
    assert.deepEqual(await localRepository(from, found.identity), found)
  }
  await assert.rejects(localRepository(scratch.home),
    refusal(Refusal, `Source no longer identifies a bare repository: ${scratch.home}`))
})

test("a listing is refused once its container, repository or checkout has been replaced", async (t) => {
  const { scratch, tip, bare, source } = atlas(t)
  const working = scratch.addCheckout(bare, "external checkout", "working", { start: tip })
  const fromContainer = (await list(source)).identity
  const fromCheckout = (await list(working)).identity

  scratch.git("clone", "-q", "--bare", bare, scratch.path("other.git"))
  writeFileSync(join(source, ".git"), `gitdir: ${scratch.path("other.git")}\n`)
  await assert.rejects(list(source, NONE, fromContainer),
    refusal(Refusal, `Repository changed since branch selection: ${source}`))
  writeFileSync(join(source, ".git"), "gitdir: ./.bare\n")
  assert.equal((await list(source, NONE, fromContainer)).identity, fromContainer)

  const nested = join(working, "apps")
  const fromNested = (await list(nested)).identity
  renameSync(nested, join(working, "kept"))
  mkdirSync(nested)
  await assert.rejects(list(nested, NONE, fromNested), refusal(Refusal, /^Repository changed/))
  assert.equal((await list(working, NONE, fromCheckout)).identity, fromCheckout)
})

// --- Directory names (B31) ---

test("a new directory name is one unused child, and not one that Git reserves", (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "sst-child-")))
  t.after(() => rmSync(root, { recursive: true }))
  const bare = join(root, ".bare")
  for (const child of ["", ".", "..", "a/b", "a\0b", "/"]) {
    assert.throws(() => unusedChild(root, bare, child),
      refusal(ChildNameConflict, "Enter one unused child directory name (not a path)."), JSON.stringify(child))
  }
  mkdirSync(join(root, "taken"))
  symlinkSync(join(root, "nowhere"), join(root, "dangling"))
  for (const child of ["taken", "dangling"]) {
    assert.throws(() => unusedChild(root, bare, child), refusal(ChildNameConflict, `Path already exists: ${join(root, child)}`))
  }

  // Case aliases that the file system accepts: the Kelvin sign, the long s and an ignored joiner.
  const kelvin = String.fromCodePoint(0x212a), longS = String.fromCodePoint(0x17f), joiner = String.fromCodePoint(0x200d)
  const git = [".git", ".GIT", `.g${joiner}it`]
  const inside = ["worktrees", `wor${kelvin}trees`, `worktree${longS}`, "Refs", "HEAD", "fetch_head", "topic.lock", "sharedindex.1"]
  for (const child of git) assert.throws(() => unusedChild(root, bare, child), refusal(ChildNameConflict, /reserved for Git/), child)
  for (const child of inside) {
    assert.equal(unusedChild(root, bare, child), join(root, child), "free beside the repository")
    assert.throws(() => unusedChild(root, root, child), refusal(ChildNameConflict, `Directory name reserved for Git: ${child}`))
  }
  assert.equal(unusedChild(root, root, "work trees"), join(root, "work trees"))
  assert.throws(() => unusedChild(join(root, "taken"), bare, "x".repeat(300)), (error) =>
    error instanceof Refusal && !(error instanceof ChildNameConflict))
})

// --- Origin's mapping and refs ---

test("refspec patterns map refs, and origin's mapping takes the first match, honours exclusions and shorthand", () => {
  assert.equal(mapRef("refs/heads/a/b", "refs/heads/*", "refs/remotes/origin/*"), "refs/remotes/origin/a/b")
  assert.equal(mapRef("refs/heads/$&-x", "refs/heads/*-x", "r/*"), "r/$&")
  assert.equal(mapRef("ab", "ab*b", "*"), null, "prefix and suffix may not overlap")
  assert.equal(mapRef("refs/heads/ab", "refs/heads/a", "r"), null)

  const mapped = (specs: string[], allowShorthand = false) => originMapping("topic", specs, { allowShorthand })
  assert.equal(mapped([]), null)
  assert.equal(mapped(["+refs/heads/*:refs/remotes/one/*", "refs/heads/topic:refs/remotes/two"]), "refs/remotes/one/topic")
  assert.equal(mapped(["refs/heads/topic", "refs/heads/topic:"]), null, "fetched without being stored")
  assert.equal(mapped(["refs/heads/topic", "refs/heads/*:r/*"]), "r/topic")
  assert.equal(mapped(["refs/heads/*:r/*", "^refs/heads/topic"]), null)
  assert.equal(mapped(["refs/heads/*:r/*", "^refs/heads/other"]), "r/topic")
  for (const source of ["topic", "heads/topic"]) {
    assert.equal(mapped([`+${source}:r/x`]), null)
    assert.equal(mapped([`+${source}:r/x`], true), "r/x")
  }
  assert.equal(originMapping("refs/x", ["refs/x:r/x"], { allowShorthand: true }), null, "a full ref isn't shorthand")
})

test("origin's fetch specs are read in order, and absent ones are none", async (t) => {
  const { bare, git } = atlas(t)
  assert.deepEqual(await fetchSpecs(bare), [])
  for (const spec of ["+refs/heads/*:r/*", "^refs/heads/x"]) git("config", "--add", "remote.origin.fetch", spec)
  assert.deepEqual(await fetchSpecs(bare), ["+refs/heads/*:r/*", "^refs/heads/x"])
})

test("an exact ref is found by its full path, and unusable targets are marked without contacting origin", async (t) => {
  const { scratch, seed, tip, bare, origin, git } = atlas(t)
  assert.deepEqual(await exactRef(bare, "refs/heads/fix/picker"), { oid: tip, date: 0, reason: "" })
  assert.equal(await exactRef(bare, "refs/heads/fix"), null, "a directory of refs")
  git("symbolic-ref", "refs/heads/alias", "refs/heads/fix/picker")
  const promised = scratch.commit(seed, "promised")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/promised")
  git("config", "remote.origin.promisor", "true")
  unlinkSync(join(bare, "objects", promised.slice(0, 2), promised.slice(2)))
  for (const [name, oid] of [["alias", tip], ["promised", promised]] as const) {
    assert.deepEqual(await exactRef(bare, `refs/heads/${name}`),
      { oid, date: 0, reason: "not an independent, locally available commit ref" })
  }
  assert.deepEqual(origin.contacts(), [])
})

// --- Local writes (B41) ---

/** The settings in effect for a Git command with these options, by key. */
async function settings(options: string[]): Promise<Record<string, string>> {
  const { stdout } = await gitChecked([...options, "config", "--null", "--list"])
  return Object.fromEntries(stdout.split("\0").filter(Boolean).map((entry) => {
    const end = entry.indexOf("\n")
    return [entry.slice(0, end), entry.slice(end + 1)]
  }))
}

test("a local write has hooks, the file monitor, submodules and the filters in effect switched off, nothing else", async (t) => {
  const { scratch, bare, git } = atlas(t)
  const gitDir = "--git-dir=" + bare
  scratch.configureGlobally("filter.off.smudge", "expand")
  git("config", "filter.off.smudge", "")
  git("config", "filter.a=b.process", "run")
  git("config", "filter.clean-only.clean", "shrink")
  git("config", "hook.no=te.event", "post-index-change")
  git("config", "core.hooksPath", "hooks")
  git("config", "core.fsmonitor", "true")
  git("config", "submodule.recurse", "true")

  const refs = await settings([...await noHooks(gitDir), gitDir])
  assert.deepEqual([refs["core.hookspath"], refs["hook.no=te.enabled"]], ["/dev/null", "false"])

  const files = await settings([...await localWriteOptions(gitDir), gitDir])
  assert.deepEqual([files["core.hookspath"], files["hook.no=te.enabled"], files["core.fsmonitor"], files["submodule.recurse"]],
    ["/dev/null", "false", "false", "false"])
  const filter = (name: string) => ["process", "smudge", "clean", "required"].map((setting) => files[`filter.${name}.${setting}`])
  assert.deepEqual(filter("a=b"), ["", "", undefined, "true"], "a file that needs it fails")
  // A required filter without a program would make these fail too, though nothing of theirs would run.
  assert.deepEqual(filter("off"), [undefined, "", undefined, undefined])
  assert.deepEqual(filter("clean-only"), [undefined, undefined, "shrink", undefined])
})

test("without a repository, the hooks of the user's configuration are still switched off", async (t) => {
  const { scratch } = atlas(t)
  scratch.configureGlobally("hook.mine.event", "reference-transaction")
  const config = await settings(await noHooks())
  assert.deepEqual([config["core.hookspath"], config["hook.mine.enabled"]], ["/dev/null", "false"])
})

test("a filter whose name can't be passed to Git exactly refuses instead of possibly running", async (t) => {
  const { bare } = atlas(t)
  appendFileSync(join(bare, "config"), Buffer.concat([Buffer.from('[filter "caf'), Buffer.from([0xe9]), Buffer.from('"]\n\tsmudge = run\n')]))
  await assert.rejects(localWriteOptions("--git-dir=" + bare),
    refusal(Refusal, "Can't disable a Git filter whose name is not valid UTF-8."))
})

test("a locked ref can't be moved while the body runs, and changes only when it succeeds", async (t) => {
  const { scratch, seed, tip, bare, git } = atlas(t)
  const ref = "refs/heads/fix/picker"
  const next = scratch.commit(seed, "next")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/other")
  const move = () => scratch.run(["git", "-C", bare, "update-ref", ref, next], { check: false }).status

  assert.equal(await withLockedRef(bare, ref, { verify: tip }, async () => move()), 128)
  assert.equal(git("rev-parse", ref), tip)

  const failure = new Error("body failed")
  await assert.rejects(withLockedRef(bare, ref, { update: next, from: tip }, async () => { throw failure }),
    (error) => error === failure)
  assert.equal(git("rev-parse", ref), tip)

  await withLockedRef(bare, ref, { update: next, from: tip }, async () => assert.equal(git("rev-parse", ref), tip))
  assert.equal(git("rev-parse", ref), next)
  await withLockedRef(bare, "refs/remotes/origin/new", { update: tip, from: "0".repeat(tip.length) }, async () => {})
  assert.equal(git("rev-parse", "refs/remotes/origin/new"), tip)
  assert.equal(git("update-ref", ref, tip), "", "no lock is left behind")
})

test("a ref that moved, appeared, became symbolic or is locked refuses before the body runs", async (t) => {
  const { scratch, seed, tip, bare, git } = atlas(t)
  const other = scratch.commit(seed, "other")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/other")
  git("symbolic-ref", "refs/heads/alias", "refs/heads/fix/picker")
  git("branch", "locked", tip)
  writeFileSync(join(bare, "refs/heads/locked.lock"), "")
  for (const [name, change] of [
    ["fix/picker", { verify: other }], ["gone", { verify: tip }], ["alias", { verify: tip }], ["locked", { verify: tip }],
    ["fix/picker", { update: other, from: "0".repeat(40) }], ["alias", { update: other, from: tip }],
  ] as const) {
    const ref = `refs/heads/${name}`
    await assert.rejects(withLockedRef(bare, ref, change, async () => assert.fail("ran")),
      refusal(RefChanged, `Ref changed or could not be locked: ${ref}`))
  }
  assert.deepEqual([git("rev-parse", "fix/picker"), git("symbolic-ref", "refs/heads/alias")], [tip, "refs/heads/fix/picker"])
})

// A stand-in for the transaction's Git runs `script`; every other Git is the real one.
function interceptTransaction(scratch: ScratchGit, script: string): void {
  scratch.interceptGit(`case " $* " in *' update-ref --no-deref --stdin '*) echo $$ >"$TMPDIR/pid"\n${script}\nexit ;; esac\nexec "$real_git" "$@"`)
  scratch.beforeRemoval(() => { if (existsSync(scratch.path("pid")) && isRunning(transactionPid(scratch))) kill(-transactionPid(scratch)) })
}

const transactionPid = (scratch: ScratchGit) => Number(readFileSync(scratch.path("pid"), "utf8"))

/** Pass the real Git's first `count` replies on, then touch $TMPDIR/withheld and withhold the next one. */
const withholdAfter = (count: number) => `"$real_git" "$@" | {
	${'read -r line; echo "$line"; '.repeat(count)}read -r line
	touch "$TMPDIR/withheld"
	exec sleep 60
}`

/** Let withLockedRef's 30 s limit for a reply pass at will: by calling the returned function, not by waiting. */
function replyLimit(t: TestContext): () => void {
  const start = setTimeout
  let expire: (() => void) | undefined
  t.mock.method(globalThis, "setTimeout", (run: () => void, ms: number) => {
    if (ms === 30_000) expire = run
    return start(run, ms)
  })
  return () => expire!()
}

const HANG = { timeout: 30_000 }   // the defect these are about is a wait that never ends

test("cancelling while Git withholds the lock's confirmation ends Git, releases the lock and gives the reason", HANG, async (t) => {
  const { scratch, tip, bare, git } = atlas(t)
  const ref = "refs/heads/fix/picker"
  interceptTransaction(scratch, withholdAfter(0))
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const locked = assert.rejects(withLockedRef(bare, ref, { verify: tip }, async () => assert.fail("ran"), cancel.signal),
    (error) => error === reason)
  await waitFor("the withheld reply", () => existsSync(scratch.path("withheld")))
  await waitFor("the lock", () => existsSync(join(bare, ref + ".lock")))
  cancel.abort(reason)
  await locked
  assert.equal(existsSync(join(bare, ref + ".lock")), false)
  assert.equal(isRunning(transactionPid(scratch)), false)
  git("update-ref", ref, tip)
})

test("a Git that never confirms the lock is given up without a cancel, even if it can't be asked to stop", HANG, async (t) => {
  const { scratch, tip, bare } = atlas(t)
  interceptTransaction(scratch, "trap '' TERM\ntouch \"$TMPDIR/trapped\"\nn=0; while [ $((n += 1)) -le 600 ]; do sleep 0.1; done")
  const expire = replyLimit(t)
  const refused = assert.rejects(withLockedRef(bare, "refs/heads/fix/picker", { verify: tip }, async () => assert.fail("ran")),
    refusal(RefChanged, "Ref changed or could not be locked: refs/heads/fix/picker"))
  await waitFor("the stand-in", () => existsSync(scratch.path("trapped")))
  expire()
  await refused
  assert.equal(isRunning(transactionPid(scratch)), false)
})

test("an abort during the body stops before the commit", HANG, async (t) => {
  const { tip, bare, git } = atlas(t)
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const change = { update: tip, from: "0".repeat(tip.length) }
  await assert.rejects(withLockedRef(bare, "refs/heads/new", change, async () => cancel.abort(reason), cancel.signal),
    (error) => error === reason)
  assert.equal(git("for-each-ref", "refs/heads/new"), "")
  git("branch", "new", tip)   // nothing is left locked
})

for (const cancelled of [true, false]) {
  const how = cancelled ? "cancelled" : "stalled"
  /** Move refs/heads/new to tip. Once the commit is sent, cancel, or let the time limit pass. */
  const move = async (t: TestContext, { scratch, bare, tip }: ReturnType<typeof atlas>, sent: () => boolean) => {
    const expire = replyLimit(t)
    const cancel = new AbortController()
    const moved = withLockedRef(bare, "refs/heads/new", { update: tip, from: "0".repeat(tip.length) }, async () => "done", cancel.signal)
    const settled = moved.then(() => {}, () => {})
    await waitFor("the commit to be sent", sent)
    if (cancelled) cancel.abort(new Error("cancelled"))
    else expire()
    await settled
    assert.equal(isRunning(transactionPid(scratch)), false)
    return moved
  }

  test(`${how}: a commit that Git made without confirming it counts as made`, HANG, async (t) => {
    const at = atlas(t)
    interceptTransaction(at.scratch, withholdAfter(2))
    assert.equal(await move(t, at, () => existsSync(at.scratch.path("withheld"))), "done")
    assert.equal(at.git("rev-parse", "refs/heads/new"), at.tip)
  })

  test(`${how}: a commit that Git didn't make is an error, and one that can't be checked says so`, HANG, async (t) => {
    const at = atlas(t)
    const received = at.scratch.path("received")
    const sent = () => existsSync(received) && readFileSync(received, "utf8").endsWith("\0commit\0")
    const script = `printf 'start: ok\\nprepare: ok\\n'\ncat >"$TMPDIR/received"\nexec sleep 60`
    interceptTransaction(at.scratch, script)
    await assert.rejects(move(t, at, sent), cancelled ? { message: "cancelled" }
      : refusal(Refusal, "Could not complete the ref transaction for refs/heads/new"))
    assert.equal(at.git("for-each-ref", "refs/heads/new"), "")

    rmSync(received)
    at.scratch.interceptGit(`case " $* " in
*' update-ref --no-deref --stdin '*) echo $$ >"$TMPDIR/pid"\n${script} ;;
*' for-each-ref '*) ! grep -q commit "$TMPDIR/received" || exit 1 ;;
esac
exec "$real_git" "$@"`)
    await assert.rejects(move(t, at, sent),
      refusal(RefUnconfirmed, "Git didn't confirm the change of refs/heads/new; it may have been made."))
  })
}

test("the lock doesn't outlive the process that holds it", HANG, async (t) => {
  const { scratch, tip, bare, git } = atlas(t)
  const ref = "refs/heads/fix/picker"
  const script = scratch.path("caller.mjs")
  writeFileSync(script, `
    import { withLockedRef } from ${JSON.stringify(new URL("../../src/git/branches.ts", import.meta.url).href)}
    withLockedRef(${JSON.stringify(bare)}, ${JSON.stringify(ref)}, { verify: ${JSON.stringify(tip)} }, () => {
      console.log("locked")
      process.stdin.on("data", () => process.exit(0)).on("end", () => process.exit(1)) // the end: the test is gone
      return new Promise(() => {})
    })
  `)
  const caller = spawn(process.execPath, [script], { env: scratch.env, stdio: ["pipe", "pipe", "inherit"] })
  t.after(() => { caller.kill("SIGKILL") })
  await once(caller.stdout, "data")
  assert.equal(existsSync(join(bare, ref + ".lock")), true)
  caller.stdin.write("exit\n")
  await waitFor("the lock's end", () => !existsSync(join(bare, ref + ".lock")))
  git("update-ref", ref, tip)
})

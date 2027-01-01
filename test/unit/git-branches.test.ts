// Branch listing and directory names (src/git/branches.ts) against scratch repositories.
// Covers B29's rows (default branch first, then newest; local and cached origin branches merged; the sole usable
// branch), B30 (use, switch, create or explain), B31 (slash names hyphenated, reserved and occupied directory
// names) and B39 (local listing without contacting origin). Changes are in git-branches-writes.test.ts.
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import {
  ChildNameConflict, TRACKING_NOTE, branchRows, creationRow, exactRef, fetchSpecs, listLocalBranches, localRepository,
  mapRef, originMapping, soleUsableRow, unusedChild,
} from "../../src/git/branches.ts"
import type { BranchRow } from "../../src/git/branches.ts"
import { refusal } from "../support/refusal.ts"
import { atlas } from "../support/branches.ts"

const NONE: ReadonlyMap<string, string> = new Map()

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

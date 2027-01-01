// Checkout discovery (src/worktrees/discover.ts) against real Git registries in scratch repositories.
// Covers B34 (detection by fixed path, ordinary directories launch directly, no Git without a marker, stripped
// environment, no transport), B36 (states, usability, the source's checkout highlighted, its subdirectory kept),
// B37 (revalidation on every attempt, an empty bare source bound by directory identity), A37/A44 (worktree
// preview and description) and A38's worktree-source exception.
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import {
  HomeWorktreeSources, checkoutContainer, describe, destinationSnapshot, directoryIdentity, discover, emptySourceIdentity, preview,
  revalidateCheckout, revalidateEmptySource, worktreeSource,
} from "../../src/worktrees/discover.ts"
import type { Destination } from "../../src/worktrees/discover.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"

const container = ScratchGit.template((scratch) => ({ bare: scratch.bareContainer("atlas"), source: scratch.path("atlas") }))

/** An installed scratch tree with bare container "atlas". */
function atlas(t: Cleanup) {
  const at = container(t)
  at.scratch.install(t)
  return at
}

const containerWithFirst = ScratchGit.template((scratch) => {
  const bare = scratch.bareContainer("atlas")
  return { bare, source: scratch.path("atlas"), first: scratch.addCheckout(bare, "first", "first") }
})

/** The same with checkout "first" on an unborn branch of that name. */
function withFirst(t: Cleanup) {
  const at = containerWithFirst(t)
  at.scratch.install(t)
  return at
}

function mkdir(...parts: string[]): string {
  const path = join(...parts)
  mkdirSync(path, { recursive: true })
  return path
}

function refusal(message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof Refusal, String(error))
    if (typeof message === "string") assert.equal(error.message, message)
    else assert.match(error.message, message)
    return true
  }
}

async function listed(source: string): Promise<Destination[]> {
  const destinations = await discover(source)
  assert.ok(destinations, "expected a checkout registry, not an ordinary directory")
  return destinations
}

/** first is listed as unavailable for this reason and refused at launch; the eligible checkouts are neither. */
async function assertUnavailable(source: string, first: string, reason: string | RegExp, ...eligible: string[]) {
  const rows = new Map((await listed(source)).map((dest) => [dest.path, dest]))
  assert.deepEqual([...rows.keys()].sort(), [first, ...eligible].sort())
  const shown = rows.get(first)!
  assert.equal(shown.usable, false)
  assert.equal(shown.identity, undefined)
  if (typeof reason === "string") assert.equal(shown.reason, reason)
  else assert.match(shown.reason!, reason)
  await assert.rejects(revalidateCheckout(source, first), refusal(`Checkout unavailable: ${first}: ${shown.reason}`))
  for (const path of eligible) {
    assert.equal(rows.get(path)!.usable, true)
    assert.equal((await revalidateCheckout(source, path)).target, path)
  }
}

// --- Detection (B34) ---

test("ordinary directories, clones, loose children of a container and a bare repository's insides are ordinary", async (t) => {
  const { scratch, bare, source } = withFirst(t)
  const clone = scratch.init("atlas/ordinary")
  scratch.commit(clone, "seed")
  scratch.git("-C", clone, "worktree", "add", "-q", scratch.path("linked"))
  for (const directory of [mkdir(scratch.root, "plain"), clone, mkdir(clone, "sub"), scratch.path("linked"),
                           mkdir(source, "loose"), join(bare, "objects")]) {
    assert.equal(await discover(directory), null, directory)
  }
})

test("a directory with no .git marker above it never starts Git, so it opens without Git installed", async (t) => {
  const { scratch, first } = withFirst(t)
  const plain = mkdir(scratch.root, "plain")
  const started = scratch.recordGit()
  assert.equal(await discover(plain), null)
  assert.deepEqual(started(), [])
  assert.notEqual(await discover(first), null)
  assert.notDeepEqual(started(), [], "the recorder sees discovery's Git")

  scratch.env.PATH = scratch.home
  assert.equal(await discover(plain), null)
  await assert.rejects(discover(first), refusal("Git wasn't found on PATH; it's needed to check Git repositories."))
  assert.equal(await preview(first), "Unavailable: Git wasn't found on PATH; it's needed to check Git repositories.")
})

test("a container, its .bare, a standalone bare repository and a checkout all lead to the same registry", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  for (const from of [source, bare]) {
    assert.deepEqual(await worktreeSource(from), { source: from, common: bare, relative: "." })
    assert.deepEqual((await listed(from)).map((dest) => [dest.path, dest.selected]), [[first, false]])
  }
  assert.deepEqual(await worktreeSource(first), { source: first, common: bare, selectedCheckout: first, relative: "." })
  const standalone = scratch.init("standalone.git", { bare: true })
  assert.deepEqual(await discover(standalone), [])
})

test("new checkouts go beside .bare in its container, or into a standalone bare repository", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  const standalone = scratch.init("standalone.git", { bare: true })
  const inside = scratch.addCheckout(standalone, "standalone.git/inside", "inside")
  for (const [from, container] of [[source, source], [bare, source], [first, source], [mkdir(first, "sub"), source],
                                   [standalone, standalone], [inside, standalone]] as const) {
    assert.equal(await checkoutContainer((await worktreeSource(from))!), container, from)
  }
})

test("inherited variables that name another repository don't redirect discovery", async (t) => {
  const { scratch, source, first } = withFirst(t)
  const other = scratch.init("other.git", { bare: true })
  Object.assign(scratch.env, { GIT_DIR: other, GIT_COMMON_DIR: other, GIT_WORK_TREE: scratch.home, GIT_NAMESPACE: "x" })
  assert.deepEqual((await listed(source)).map((dest) => [dest.path, dest.usable]), [[first, true]])
  assert.equal((await listed(first))[0]!.selected, true)
})

test("a source that vanished, changed or can't be classified is refused, not launched directly", async (t) => {
  const { scratch, source, first } = withFirst(t)
  const gone = scratch.path("gone")
  await assert.rejects(discover(gone), refusal(`Directory not found: ${gone}`))
  const link = scratch.path("link")
  symlinkSync(first, link)
  await assert.rejects(discover(link), refusal(`Selected directory changed: ${link}`))
  writeFileSync(join(source, ".git"), "gitdir: ./missing\n")
  await assert.rejects(discover(source), refusal(new RegExp(`^Couldn't classify the Git repository ${source}: fatal: `)))
})

test("a failed or malformed listing is refused", async (t) => {
  const { scratch, bare, source } = withFirst(t)
  const listing = (script: string) =>
    scratch.interceptGit(`case " $* " in *' worktree list '*) ${script};; esac\nexec "$real_git" "$@"`)
  listing("echo 'registry unavailable' >&2; exit 1")
  await assert.rejects(discover(source), refusal(`Couldn't list the worktrees of ${bare}: registry unavailable`))
  const oid = "0".repeat(40)
  for (const [output, problem] of [
    ["", "unterminated"],
    [`worktree ${source}\\0bare\\0\\0worktree /x\\0HEAD ${oid}\\0`, "unterminated"],
    [`worktree ${source}\\0bare\\0\\0\\0`, "empty record"],
    [`worktree ${source}\\0bare\\0\\0worktree x\\0HEAD ${oid}\\0\\0`, "record without an absolute worktree path"],
    [`worktree ${source}\\0bare\\0\\0worktree /x\\0HEAD ${oid}\\0novel\\0\\0`, "unexpected attribute 'novel'"],
    [`worktree ${source}\\0bare\\0\\0worktree /x\\0HEAD short\\0\\0`, "inconsistent checkout record"],
    [`worktree ${source}\\0bare\\0\\0worktree /x\\0HEAD ${oid}\\0branch refs/heads/a\\0detached\\0\\0`, "inconsistent checkout record"],
    [`worktree ${source}\\0HEAD ${oid}\\0detached\\0\\0`, "no bare repository record"],
    [`worktree /elsewhere\\0bare\\0\\0`, "no bare repository record"],
  ]) {
    listing(`printf '${output}'; exit 0`)
    await assert.rejects(discover(source), refusal(`Git returned an unexpected worktree listing for ${bare} (${problem}).`))
  }
})

// --- Listing (B36) ---

test("checkouts are listed in Git's order with their state, branch and commit", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  const commit = scratch.commit(first, "seed")
  const unborn = scratch.addCheckout(bare, "unborn", "topic/new")
  const detached = scratch.detachedCheckout(bare, "group\nname/inspection", commit)
  scratch.worktree(bare, "lock", "--reason", "off\tline", unborn)
  scratch.worktree(bare, "lock", detached)
  const order = scratch.worktree(bare, "list", "--porcelain", "-z").split("\0").filter((field) => field.startsWith("worktree "))
  const destinations = await listed(source)
  assert.deepEqual(destinations.map((dest) => "worktree " + dest.path), order.slice(1))
  const byPath = new Map(destinations.map((dest) => [dest.path, dest.checkout]))
  assert.deepEqual(byPath.get(first), { path: first, state: "branch first", notes: "", usable: true, branch: "first", head: commit })
  assert.deepEqual(byPath.get(unborn),
    { path: unborn, state: "branch topic/new, unborn, locked: off line", notes: ", unborn, locked: off line", usable: true, branch: "topic/new" })
  assert.deepEqual(byPath.get(detached), { path: detached, state: "detached, locked", notes: ", locked", usable: true, head: commit })
})

test("a nested source selects its owner and keeps its whole subdirectory in the others", async (t) => {
  const { scratch, bare, first } = withFirst(t)
  const second = scratch.addCheckout(bare, "second", "second")
  const missing = scratch.addCheckout(bare, "third", "third")
  const source = mkdir(first, "apps/cli\n")
  const sibling = mkdir(second, "apps/cli\n")
  const destinations = new Map((await listed(source)).map((dest) => [dest.path, dest]))
  const shown = (path: string) => {
    const { target, relative, selected, usable, reason } = destinations.get(path)!
    return { target, relative, selected, usable, reason }
  }
  assert.deepEqual(shown(first), { target: source, relative: "apps/cli\n", selected: true, usable: true, reason: undefined })
  assert.deepEqual(shown(second), { target: sibling, relative: "apps/cli\n", selected: false, usable: true, reason: undefined })
  const absent = join(missing, "apps/cli\n")
  assert.deepEqual(shown(missing), { target: absent, relative: "apps/cli\n", selected: false, usable: false,
                                     reason: `Directory not found: ${absent}` })
  assert.equal(destinations.get(missing)!.checkout.usable, true, "only the subdirectory is missing")
  assert.equal(existsSync(absent), false)
})

test("a subdirectory that leads out of its checkout is unavailable", async (t) => {
  const { scratch, bare, first } = withFirst(t)
  const second = scratch.addCheckout(bare, "second", "second")
  const source = mkdir(first, "apps")
  symlinkSync(mkdir(scratch.root, "second-apps"), join(second, "apps"))   // a sibling sharing the checkout's prefix
  const outside = (await listed(source)).find((dest) => dest.path === second)!
  assert.deepEqual([outside.usable, outside.reason], [false, "Directory points outside the checkout: apps"])
  await assert.rejects(revalidateCheckout(source, second), refusal("Directory points outside the checkout: apps"))
})

test("a source spelled in another letter case still finds its own subdirectory", async (t) => {
  const { scratch, first } = withFirst(t)
  const apps = mkdir(first, "apps")
  const alias = scratch.path("FIRST", "APPS")
  if (!existsSync(alias)) return t.skip("case-sensitive file system")
  const [dest] = await listed(alias)
  assert.deepEqual([dest!.selected, dest!.target], [true, apps])
})

test("relative registry links (worktree.useRelativePaths) are followed both ways", async (t) => {
  const { scratch, bare, source } = atlas(t)
  scratch.git("-C", bare, "config", "worktree.useRelativePaths", "true")
  const relative = scratch.addCheckout(bare, "atlas/relative", "topic")
  assert.deepEqual((await listed(source)).map((dest) => [dest.path, dest.reason]), [[relative, undefined]])
  assert.equal((await listed(relative))[0]!.selected, true)
})

test("discovery never contacts origin", async (t) => {
  const { scratch, bare, first } = withFirst(t)
  const address = "git@github.com:acme/atlas.git"
  const origin = scratch.hostedOrigin(scratch.init("origin.git", { bare: true }), address)
  scratch.git("-C", bare, "remote", "add", "origin", address)
  scratch.git("-C", first, "ls-remote", "origin")
  assert.equal(origin.contacts().length, 1, "the transport records contacts")
  await listed(mkdir(first, "apps"))
  await preview(first)
  await revalidateCheckout(first, first)
  assert.equal(origin.contacts().length, 1)
})

// --- Eligibility ---

test("a missing locked checkout stays listed", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  scratch.worktree(bare, "lock", first)
  renameSync(first, scratch.path("moved"))
  await assertUnavailable(source, first, "Missing (locked; it may be on unavailable media).")
})

test("a removed checkout leaves an empty registry", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  scratch.worktree(bare, "remove", first)
  assert.deepEqual(await discover(source), [])
  await assert.rejects(revalidateCheckout(source, first), refusal(`Checkout no longer registered: ${first}`))
})

test("an unrelated clone in a checkout's place is not adopted", async (t) => {
  const { scratch, source, first } = withFirst(t)
  renameSync(first, scratch.path("moved"))
  scratch.init("first")
  await assertUnavailable(source, first, "Not linked to this repository.")
})

test("a link to a sibling's .git doesn't make a checkout eligible", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  const sibling = scratch.addCheckout(bare, "second", "second")
  renameSync(first, scratch.path("moved"))
  mkdirSync(first)
  symlinkSync(join(sibling, ".git"), join(first, ".git"))
  await assertUnavailable(source, first, "Its registry entry points elsewhere.", sibling)
})

test("a checkout redirected to a different common repository is not eligible", async (t) => {
  const { scratch, source, first } = withFirst(t)
  const other = scratch.init("other.git", { bare: true })
  const admin = scratch.git("-C", first, "rev-parse", "--absolute-git-dir").trim()
  writeFileSync(join(admin, "commondir"), other + "\n")
  await assertUnavailable(source, first, "Not linked to this repository.")
})

test("a checkout whose .git names the bare repository itself is not eligible", async (t) => {
  const { bare, source, first } = withFirst(t)
  writeFileSync(join(first, ".git"), `gitdir: ${bare}\n`)
  await assertUnavailable(source, first, "Not linked to this repository.")
})

test("a path reused by another checkout is offered once, as the checkout that is there now", async (t) => {
  for (const [stale, live] of [["one", "two"], ["two", "one"]] as const) {   // whichever Git lists first
    const { scratch, bare, source } = atlas(t)
    const paths = { one: scratch.addCheckout(bare, "one", "one"), two: scratch.addCheckout(bare, "two", "two") }
    const reused = paths[stale]
    renameSync(reused, scratch.path("moved"))   // its registration still names the old path
    renameSync(paths[live], reused)
    writeFileSync(join(bare, "worktrees", live, "gitdir"), join(reused, ".git\n"))
    assert.equal(scratch.worktree(bare, "list", "--porcelain").split(`worktree ${reused}\n`).length - 1, 2,
      "both registrations name the path")
    assert.deepEqual((await listed(source)).map((dest) => [dest.path, dest.usable, dest.checkout.branch]),
      [[reused, true, live]])
    await assert.rejects(revalidateCheckout(source, reused, stale),
      refusal(`Checkout is no longer on the selected branch ${stale}: ${reused}`))
  }
})

test("a checkout that can't be read is not eligible", { skip: process.getuid?.() === 0 }, async (t) => {
  const { scratch, source, first } = withFirst(t)
  scratch.beforeRemoval(() => chmodSync(first, 0o700))
  chmodSync(first, 0o100)
  await assertUnavailable(source, first, "Not accessible.")
})

test("a registered path that isn't UTF-8 is listed with the reason", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  scratch.worktree(bare, "lock", first)   // a locked checkout may be missing without being stale
  const admin = scratch.git("-C", first, "rev-parse", "--absolute-git-dir").trim()
  writeFileSync(join(admin, "gitdir"), Buffer.concat([Buffer.from(first), Buffer.from([0xff]), Buffer.from("/.git\n")]))
  assert.deepEqual((await listed(source)).map((dest) => [dest.path, dest.reason]),
    [[first + "\ufffd", "Its path is not valid UTF-8."]])
})

// --- Selection binding (B37) ---

test("a snapshot survives JSON and binds an exact path with controls and a trailing newline", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  const odd = scratch.addCheckout(bare, "odd\t\x01\x1b[31m\x7f\u009b\n", "topic")
  const chosen = (await listed(odd)).find((dest) => dest.selected)!
  const snapshot = JSON.parse(JSON.stringify(destinationSnapshot(chosen)))
  assert.deepEqual([snapshot.path, snapshot.target], [odd, odd])
  assert.equal((await revalidateCheckout(source, odd, undefined, snapshot)).target, odd)
  await assert.rejects(revalidateCheckout(source, first, undefined, snapshot),
    refusal(`Selected directory was replaced: ${odd}`))
})

test("a replaced subdirectory is refused on every attempt, though the new one looks the same", async (t) => {
  const { first } = withFirst(t)
  const source = mkdir(first, "apps/cli")
  const snapshot = destinationSnapshot((await listed(source))[0]!)
  renameSync(source, join(first, "kept"))
  mkdirSync(source)
  for (let attempt = 0; attempt < 2; attempt++) {
    await assert.rejects(revalidateCheckout(source, first, undefined, snapshot),
      refusal(`Selected directory was replaced: ${source}`))
  }
})

test("a choice that bound a branch is refused after the checkout moves to another", async (t) => {
  const { scratch, source, first } = withFirst(t)
  scratch.commit(first, "seed")
  const [chosen] = await listed(source)
  const bound = destinationSnapshot(chosen!, { bindBranch: true })
  const unbound = destinationSnapshot(chosen!)
  assert.equal((await revalidateCheckout(source, first, undefined, bound)).checkout.branch, "first")
  scratch.git("-C", first, "switch", "-q", "-c", "other")
  await assert.rejects(revalidateCheckout(source, first, undefined, bound),
    refusal(`Checkout is no longer on the selected branch first: ${first}`))
  assert.equal((await revalidateCheckout(source, first, undefined, unbound)).checkout.branch, "other")
})

test("a vanished choice is refused, never downgraded to a direct launch", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  const snapshot = destinationSnapshot((await listed(source))[0]!)
  scratch.worktree(bare, "remove", first)
  await assert.rejects(revalidateCheckout(source, first, undefined, snapshot),
    refusal(`Checkout no longer registered: ${first}`))
  rmSync(join(source, ".git"))
  await assert.rejects(revalidateCheckout(source, first, undefined, snapshot),
    refusal(`Checkout no longer registered: ${first}`))
})

test("an invalid snapshot is refused, not ignored", async (t) => {
  const { source, first } = withFirst(t)
  for (const snapshot of [null, "x", { path: first, target: first }]) {
    await assert.rejects(revalidateCheckout(source, first, undefined, snapshot), refusal(/^Couldn't verify the selected worktree/))
  }
})

test("a direct launch needs the same empty bare source that was offered", async (t) => {
  const { scratch, bare, source } = atlas(t)
  const identity = directoryIdentity(source)
  await revalidateEmptySource(source, identity)

  const noLongerEmpty = refusal(`The source is no longer a bare repository with no checkouts: ${source}`)
  const checkout = scratch.addCheckout(bare, "first", "first")
  await assert.rejects(revalidateEmptySource(source, identity), noLongerEmpty)
  scratch.worktree(bare, "remove", checkout)
  await revalidateEmptySource(source, identity)

  renameSync(source, scratch.path("kept"))
  scratch.bareContainer("atlas")
  await assert.rejects(revalidateEmptySource(source, identity), refusal(`Selected directory was replaced: ${source}`))
  rmSync(source, { recursive: true })
  mkdirSync(source)
  await assert.rejects(revalidateEmptySource(source, directoryIdentity(source)), noLongerEmpty)
})

test("an empty source that's replaced while Git lists it isn't bound to the replacement", async (t) => {
  const { scratch, source } = atlas(t)
  scratch.bareContainer("other")
  const [listed, replacement] = [directoryIdentity(source), directoryIdentity(scratch.path("other"))]
  scratch.interceptGit(`case " $* " in *' worktree list '*) [ -e "$TMPDIR/kept" ] || { mv "$TMPDIR/atlas" "$TMPDIR/kept"; mv "$TMPDIR/other" "$TMPDIR/atlas"; } ;; esac
exec "$real_git" "$@"`)
  const listing = await discover(source)
  assert.deepEqual(listing, [])
  assert.equal(directoryIdentity(source), replacement)
  const identity = emptySourceIdentity(listing)
  assert.equal(identity, listed)
  await assert.rejects(revalidateEmptySource(source, identity), refusal(`Selected directory was replaced: ${source}`))
})

// --- Home details (A37, A38, A44) ---

test("the preview counts usable destinations for this source, and describes a running session's checkout", async (t) => {
  const { scratch, bare, source, first } = withFirst(t)
  const second = scratch.addCheckout(bare, "second", "second")
  const [apps, docs, sibling] = [mkdir(first, "apps"), mkdir(first, "docs"), mkdir(second, "apps")]
  assert.equal(await preview(docs), "chosen after Enter · 1 of 2 usable")
  assert.equal(await preview(apps), "chosen after Enter · 2 of 2 usable")
  assert.equal(await preview(apps, sibling), `second · branch second, unborn · of ${apps}`)
  assert.equal(await preview(apps, sibling, undefined, (path) => path.replace(apps, "~/apps")), "second · branch second, unborn · of ~/apps")
  assert.equal(await preview(apps, scratch.home), "—")
  assert.equal(await preview(scratch.home), "—")
  assert.equal(await preview(scratch.init("empty.git", { bare: true })),
    "no checkout worktrees; choose first worktree or open directly")
  writeFileSync(join(source, ".git"), "gitdir: ./missing\n")
  assert.match(await preview(source), /^Unavailable: Couldn't classify the Git repository /)
  assert.equal(await preview(source, first), "—", "unverifiable is unknown, not an error")
})

test("the description of a moved link is unavailable, not its branch", async (t) => {
  const { scratch, source, first } = withFirst(t)
  assert.equal(await describe(source, first), `first · branch first, unborn · of ${source}`)
  renameSync(join(first, ".git"), scratch.path("moved-link"))
  assert.equal(await describe(source, first),
    `first · Unavailable: Stale: gitdir file points to non-existent location · of ${source}`)
})

test("a description needs the exact registered root", async (t) => {
  const { source, first } = withFirst(t)
  assert.equal(await describe(source, mkdir(first, "sub")), null)
  assert.equal(await describe(source, source), null)
  assert.equal(await describe(first, first), null)
})

test("an aborted preview rejects instead of reporting an unavailable or unknown worktree", async (t) => {
  const { source, first } = withFirst(t)
  for (const sessionRoot of [undefined, first]) {
    const cancel = new AbortController()
    const pending = preview(source, sessionRoot, cancel.signal)
    cancel.abort()
    await assert.rejects(pending, { name: "AbortError" })
  }
})

test("Home asks Git once for all the subdirectories of a checkout, and notices a nested clone next time", async (t) => {
  const { scratch, first } = withFirst(t)
  const [apps, docs] = [mkdir(first, "apps"), mkdir(first, "docs")]
  const started = scratch.recordGit()
  const sources = new HomeWorktreeSources()
  assert.deepEqual(await Promise.all([apps, docs, first].map((path) => sources.includes(path))), [true, true, true])
  assert.equal(started().length, 1)
  scratch.init("first/docs")
  assert.equal(await new HomeWorktreeSources().includes(docs), false)
  assert.equal(await new HomeWorktreeSources().includes(apps), true)
})

test("Home offers a container itself, not its loose children or an ordinary clone", async (t) => {
  const { scratch, bare, source } = withFirst(t)
  const sources = new HomeWorktreeSources()
  assert.equal(await sources.includes(source), true)
  assert.equal(await sources.includes(bare), true)
  assert.equal(await sources.includes(mkdir(source, "loose")), false)
  assert.equal(await sources.includes(scratch.init("clone")), false)
  assert.equal(await sources.includes(scratch.home), false)
})

test("Home doesn't trust a registered path whose link names its sibling", async (t) => {
  const { scratch, bare, first } = withFirst(t)
  const sibling = scratch.addCheckout(bare, "second", "second")
  copyFileSync(join(sibling, ".git"), join(first, ".git"))
  assert.equal(await new HomeWorktreeSources().includes(first), false)
  assert.equal(await new HomeWorktreeSources().includes(sibling), true)
})

test("Home reports a source it can't classify", async (t) => {
  const { scratch, source } = withFirst(t)
  const gone = scratch.path("gone")
  await assert.rejects(new HomeWorktreeSources().includes(gone), refusal(`Directory not found: ${gone}`))
  writeFileSync(join(source, ".git"), "gitdir: ./missing\n")
  await assert.rejects(new HomeWorktreeSources().includes(source), refusal(/^Couldn't classify the Git repository /))
})

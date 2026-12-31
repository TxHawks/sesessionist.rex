// The worktree chooser's rows (src/worktrees/choices.ts) for real registered checkouts in scratch repositories.
// Covers B35 (one checkout is still a choice), B36 (rows, order, summary, running sessions matched by session
// root, SEVERAL_RUNNING, the highlighted row), B37 (each row binds its exact destination) and B42 (final names).
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, renameSync, rmSync } from "node:fs"
import { join } from "node:path"
import type { Association, RunningSession } from "../../src/types.ts"
import { discover, revalidateCheckout, revalidateEmptySource } from "../../src/worktrees/discover.ts"
import { SEVERAL_RUNNING, chooserRows } from "../../src/worktrees/choices.ts"
import type { ChooserRow } from "../../src/worktrees/choices.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"

const ODD = "odd\t\x01\x1b[31m\x7f\u009b\n"   // tab, SOH, an escape sequence, DEL, a C1 CSI, a trailing newline
const SHOWN_ODD = "odd   [31m   "

function atlas(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.install(t)
  return { scratch, bare: scratch.bareContainer("atlas"), source: scratch.path("atlas") }
}

/** The chooser for source, with running sessions {session ID: recorded session root}. */
async function choose(source: string, roots: Record<string, string> = {}, opts: { base?: string; dead?: string[] } = {}) {
  const associations: Record<string, Association> = {}
  const running: RunningSession[] = [{ session_id: "session:unknown", label: "started elsewhere" }]
  for (const [session_id, root] of Object.entries(roots)) {
    associations[session_id] = { root, preset_id: "dev", origin: { kind: "project", project_id: "atlas" } }
    if (!opts.dead?.includes(session_id)) running.push({ session_id, label: "Atlas" })
  }
  const destinations = await discover(source)
  assert.ok(destinations)
  return chooserRows(destinations, opts.base ?? "Atlas", associations, running, source)
}

/** The checkout row that binds path. */
function binding(rows: ChooserRow[], path: string) {
  const row = rows.find((candidate) => candidate.kind === "checkout" && candidate.snapshot?.path === path)
  assert.ok(row?.kind === "checkout" && row.snapshot, `no usable row for ${path}`)
  return row
}

test("a single checkout is offered with creation, but not the source itself", async (t) => {
  const { scratch, bare, source } = atlas(t)
  const review = scratch.addCheckout(bare, "review", "topic")
  const { rows, summary } = await choose(source)
  assert.equal(summary, "Choose a worktree · 1 of 1 usable")
  const { snapshot, ...shown } = binding(rows, review)
  assert.deepEqual(shown, { kind: "checkout", leaf: "review", state: "branch topic, unborn", branch: "topic", label: "Launch",
                            target: review, sessionName: "Atlas · review", status: "Launch", selected: true })
  assert.deepEqual(rows.slice(1), [{ kind: "create", leaf: "Create worktree…", state: "Local branch",
    label: "Create worktree…", target: source, sessionName: "—", status: "Select branch", selected: false }])
  assert.equal((await revalidateCheckout(source, snapshot.path, snapshot.branch, snapshot)).target, review)
})

test("an empty registry offers the first worktree, highlighted, and the source itself, bound to its identity", async (t) => {
  const { source } = atlas(t)
  const { rows, summary } = await choose(source, {}, { base: "Atlas\x1b[31m" })
  assert.equal(summary, "No checkout worktrees. Create one or open the source itself.")
  assert.deepEqual(rows.map((row) => [row.kind, row.leaf, row.selected]),
    [["create", "Create first worktree…", true], ["open-directly", "Open this folder directly", false]])
  const direct = rows[1]!
  assert.ok(direct.kind === "open-directly")
  assert.deepEqual([direct.state, direct.target, direct.sessionName, direct.status],
    ["No checkouts", source, "Atlas [31m", "Launch"])
  assert.equal(direct.snapshot.source, source)
  await revalidateEmptySource(direct.snapshot.source, direct.snapshot.identity)
})

test("the source's own checkout is highlighted, wherever Git lists it; otherwise the first row is", async (t) => {
  const { scratch, bare, source } = atlas(t)
  const paths = ["one", "two", "three"].map((name) => scratch.addCheckout(bare, name, name))
  for (const from of [source, ...paths]) {
    const { rows } = await choose(from)
    const selected = rows.filter((row) => row.selected)
    assert.equal(selected.length, 1)
    assert.equal(selected[0]!.target, from === source ? rows[0]!.target : from)
  }
})

test("a running session matches the session root, not the checkout", async (t) => {
  const { scratch, bare } = atlas(t)
  const review = scratch.addCheckout(bare, "review", "review")
  const feature = scratch.addCheckout(bare, "feature", "feature")
  for (const root of [review, feature]) mkdirSync(join(root, "apps/cli"), { recursive: true })
  const source = join(review, "apps/cli")
  const { rows, summary } = await choose(source, { "session:other": review, "session:twin": join(feature, "apps/cli") })
  assert.equal(summary, "Choose a worktree · 2 of 2 usable")
  assert.deepEqual([binding(rows, review).runningSessionId, binding(rows, review).label], [undefined, "Launch"])
  const running = binding(rows, feature)
  assert.deepEqual([running.runningSessionId, running.label, running.status, running.target],
    ["session:twin", "Running → Switch", "Running → Switch · session:twin", join(feature, "apps/cli")])
  assert.equal(running.snapshot!.target, join(feature, "apps/cli"), "a switch is rechecked against its destination too")
})

test("several running sessions at one root make it unavailable; sessions that ended don't count", async (t) => {
  const { scratch, bare, source } = atlas(t)
  const review = scratch.addCheckout(bare, "review", "review")
  const roots = { "session:1": review, "session:2": review }
  const { rows, summary } = await choose(source, roots)
  assert.equal(SEVERAL_RUNNING, "Multiple running sessions match this worktree. Choose a running session on the home screen.")
  assert.equal(rows[0]!.label, "Unavailable: " + SEVERAL_RUNNING)
  assert.equal(rows[0]!.unavailable, `Unavailable: ${review}\n${SEVERAL_RUNNING}`)
  assert.deepEqual([rows[0]!.snapshot, rows[0]!.runningSessionId], [undefined, undefined])
  assert.equal(summary, "No usable checkouts. Select one to see why, or create a worktree.")
  assert.equal(rows[1]!.leaf, "Create worktree…")
  assert.equal(rows.length, 2)

  const ended = await choose(source, roots, { dead: ["session:2"] })
  assert.equal(binding(ended.rows, review).runningSessionId, "session:1")
})

test("an unavailable checkout says why, even with a running session at its root", async (t) => {
  const { scratch, bare, source } = atlas(t)
  const kept = scratch.addCheckout(bare, "kept", "kept")
  const gone = scratch.addCheckout(bare, "gone", "gone")
  scratch.worktree(bare, "lock", gone)
  rmSync(gone, { recursive: true })
  const { rows, summary } = await choose(source, { "session:1": gone })
  const reason = "Missing (locked; it may be on unavailable media)."
  const row = rows.find((candidate) => candidate.leaf === "gone")!
  assert.deepEqual([row.unavailable, row.status, row.sessionName, row.state],
    [`Unavailable: ${gone}\n${reason}`, "Unavailable: " + reason, "Atlas · gone", "branch gone, unborn, locked"])
  assert.equal(row.snapshot, undefined)
  assert.equal(binding(rows, kept).label, "Launch")
  assert.equal(summary, "Choose a worktree · 1 of 2 usable")
})

test("rows show no controls, while the binding keeps the exact path", async (t) => {
  const { scratch, bare, source } = atlas(t)
  const odd = scratch.addCheckout(bare, ODD, "topic")
  const row = binding((await choose(source, { "session:1": odd })).rows, odd)
  const shown = scratch.path(SHOWN_ODD.trimEnd()) + "   "
  assert.deepEqual([row.leaf, row.target, row.sessionName], [SHOWN_ODD, shown, "Atlas · odd   [31m  "])
  assert.equal(row.runningSessionId, "session:1")
  assert.equal(row.snapshot!.target, odd)
})

test("an empty source that's replaced before its rows are built stays bound to the directory that was listed", async (t) => {
  const { scratch, source } = atlas(t)
  const destinations = (await discover(source))!
  renameSync(source, scratch.path("kept"))
  scratch.bareContainer("atlas")
  const direct = chooserRows(destinations, "Atlas", {}, [], source).rows[1]!
  assert.ok(direct.kind === "open-directly")
  const verify = () => revalidateEmptySource(source, direct.snapshot.identity)
  await assert.rejects(verify(), { name: "Refusal", message: `Selected directory was replaced: ${source}` })
  rmSync(source, { recursive: true })
  renameSync(scratch.path("kept"), source)
  await verify()
})

// How much and how lately something was used (src/state/frecency.ts), from the uses in the record. Reading and writing the
// record is in uses.test.ts, and what frecency does to the order of matches in catalog-rank.test.ts. Both together, with
// real files, are in app-controller.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { sumUses } from "../../src/state/frecency.ts"
import type { Launch, Use } from "../../src/state/uses.ts"

const NOW = 1_800_000_000
const MINUTE = 60
const DAY = 24 * 60 * MINUTE

/** Uses of a session of which only the ID is known, as long ago as `ages` say, in seconds. */
const uses = (sessionId: string, ...ages: number[]): Use[] => ages.map((age) => ({ time: NOW - age, sessionId }))

test("each use is worth 1 when it happens, and half as much every 7 days", () => {
  const { session: of } = sumUses([...uses("s:a", 0, 7 * DAY, 14 * DAY), ...uses("s:b", 21 * DAY)], {}, NOW)
  assert.equal(of("s:a"), 1.75)
  assert.equal(of("s:b"), 0.125)
  assert.equal(of("s:never"), 0)
})

test("a use less than an hour after the last one that counted doesn't count", () => {
  const count = (...ages: number[]) => Math.round(sumUses(uses("s:a", ...ages), {}, NOW).session("s:a") * 10) / 10
  assert.equal(count(0, 1), 1)
  assert.equal(count(0, 60 * MINUTE - 1), 1)
  assert.equal(count(0, 60 * MINUTE), 2)
  assert.equal(count(0, 40 * MINUTE, 80 * MINUTE), 2, "the one in between doesn't count, so the last one does")
  assert.equal(count(80 * MINUTE, 0, 40 * MINUTE), 2, "whatever their order in the record")
  assert.equal(count(...Array.from({ length: 180 }, (_, minutes) => minutes * MINUTE)), 3)
})

const atlas: Launch = { origin: { kind: "project", project_id: "atlas" }, root: "/code/atlas" }
const adhoc = (base_name: string): Launch =>
  ({ origin: { kind: "adhoc", preset_id: "dev", source_dir: "/code/atlas", base_name }, root: "/code/atlas" })
const notes = adhoc("atlas")

test("a session has the uses of its launch origin in its folder, also those of sessions that have ended", () => {
  const ended = uses("s:ended", 0, 7 * DAY).map((use) => ({ ...use, launch: atlas }))
  const { session: of } = sumUses([...ended, ...uses("s:other", 0)], {
    "s:new": atlas, "s:tree": { ...atlas, root: "/code/atlas/fix" }, "s:notes": notes, "s:renamed": adhoc("other"),
  }, NOW)
  assert.equal(of("s:new"), 1.5)
  assert.deepEqual(["s:tree", "s:notes", "s:renamed"].map(of), [0, 0, 0], "another worktree, and another origin in the same folder")
})

test("a project or a recent launch has the uses of its launch origin in all folders, at most one an hour in each", () => {
  const tree = { ...atlas, root: "/code/atlas/fix" }
  const notesTree = { ...notes, root: "/code/notes/fix" }
  const { session, origin } = sumUses([
    { time: NOW, sessionId: "s:main", launch: atlas }, { time: NOW - MINUTE, sessionId: "s:main", launch: atlas },
    { time: NOW - 2 * MINUTE, sessionId: "s:tree", launch: tree }, ...uses("s:tree", 7 * DAY),
    { time: NOW - 14 * DAY, sessionId: "s:notes", launch: notes }, { time: NOW - 14 * DAY, sessionId: "s:notes", launch: notesTree },
    { time: NOW - 21 * DAY, sessionId: "s:renamed", launch: adhoc("other") }, ...uses("s:outside", 0),
  ], { "s:tree": tree }, NOW)
  const rounded = (count: number) => count.toFixed(3)
  assert.deepEqual(["s:main", "s:tree"].map(session).map(rounded), ["1.000", "1.500"])
  assert.equal(rounded(origin(atlas.origin)), "2.500")
  assert.equal(rounded(origin(notes.origin)), "0.500", "the folder has the project's sessions, too, but they're not of this origin")
  assert.equal(rounded(origin(adhoc("other").origin)), "0.125")
  assert.equal(origin({ kind: "project", project_id: "never" }), 0)
})

test("a use without a launch counts for what the history says that its session was started from", () => {
  const launches = { "s:ended": atlas, "s:new": atlas }
  const { session: of } = sumUses([...uses("s:ended", 0), ...uses("s:new", 7 * DAY), ...uses("s:outside", 14 * DAY)], launches, NOW)
  assert.deepEqual(["s:new", "s:outside"].map(of), [1.5, 0.25])
})

test("flipping between two sessions is at most one use an hour for each, whoever recorded it", () => {
  // A week ago, for two hours: the launcher goes from one to the other, and 5 minutes later the last-session key goes back,
  // which knows only IDs. After an hour, they change roles.
  const flips = Array.from({ length: 24 }, (_, n): Use => {
    const [sessionId, launch] = n % 2 ? ["s:a", atlas] as const : ["s:b", notes] as const
    return { time: NOW - 7 * DAY + n * 5 * MINUTE, sessionId, ...((n % 2 === 1) === n < 12 && { launch }) }
  })
  const { session: of } = sumUses(flips, { "s:a": atlas, "s:b": notes }, NOW)
  assert.deepEqual(["s:a", "s:b"].map((id) => of(id).toFixed(2)), ["1.00", "1.00"])
})

test("a session whose launch isn't known, or not any more, has the uses of its ID", () => {
  const recorded = [...uses("s:a", 0), ...uses("s:a", 7 * DAY).map((use) => ({ ...use, launch: atlas })), ...uses("s:b", 0)]
  const { session: of } = sumUses(recorded, {}, NOW)
  assert.deepEqual(["s:a", "s:b", "toString"].map(of), [1.5, 1, 0])
})

test("the use of a layout isn't one of the session that it was chosen for", () => {
  const { session: of } = sumUses([{ time: NOW - 7 * DAY, sessionId: "s:a", presetId: "dev" }, ...uses("s:a", 7 * DAY - 1)], {}, NOW)
  assert.equal(of("s:a").toFixed(2), "0.50")
  assert.equal(sumUses([{ time: NOW, sessionId: "s:a", presetId: "dev" }], { "s:a": atlas }, NOW).session("s:a"), 0)
})

test("a layout has the uses for which it was chosen, whatever the session and folder, at most one an hour, and they fade as well", () => {
  const chosen = (presetId: string, sessionId: string, age: number): Use => ({ time: NOW - age, sessionId, presetId })
  const { layout: of } = sumUses([
    chosen("dev", "s:a", 0), ...uses("s:a", 0), ...uses("dev", DAY), { ...uses("s:b", 2 * DAY)[0]!, launch: notes },
    chosen("dev", "s:c", 7 * DAY), chosen("docs", "s:d", 7 * DAY + 10 * MINUTE), chosen("dev", "s:b", 7 * DAY + 30 * MINUTE),
  ], {}, NOW)
  assert.deepEqual(["dev", "docs", "plain", "toString"].map((id) => of(id).toFixed(2)), ["1.50", "0.50", "0.00", "0.00"])
})

test("time alone changes no order, not even where uses are as good as equal", () => {
  const recorded = [
    ...uses("s:a", 0, 30 * DAY), ...uses("s:b", 2 * DAY, 3 * DAY), ...uses("s:c", DAY, 100 * DAY), ...uses("s:d", 100 * DAY, DAY),
    ...uses("s:e", DAY + 1, 100 * DAY),
  ]
  const spread = [100, 41, 29, 17, 11, 3].flatMap((days, nth): Use[] => [
    { time: NOW - days * DAY, sessionId: "s:all" }, { time: NOW - days * DAY, sessionId: `s:${nth}`, launch: { ...atlas, root: `/${nth % 3}` } },
  ])
  const order = (now: number) => {
    const { session: of } = sumUses(recorded, {}, now)
    assert.equal(of("s:c"), of("s:d"))
    const { session, origin } = sumUses(spread, {}, now)
    assert.equal(origin(atlas.origin), session("s:all"), "the same uses, in several folders and in one")
    return ["s:a", "s:b", "s:c", "s:d", "s:e"].sort((a, b) => of(b) - of(a))
  }
  assert.deepEqual(order(NOW), ["s:b", "s:a", "s:c", "s:d", "s:e"])
  for (const days of [1, 10, 400, 3000]) assert.deepEqual(order(NOW + days * DAY + 12345), order(NOW), `${days} days later`)
})

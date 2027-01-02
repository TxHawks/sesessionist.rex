// How much and how lately something was used (src/state/frecency.ts), from the uses in the record. Reading and writing the
// record is in uses.test.ts, and what frecency does to the order of matches in catalog-rank.test.ts. Both together, with
// real files, are in app-controller.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { sumUses } from "../../src/state/frecency.ts"
import type { Launch, Use } from "../../src/state/uses.ts"

const NOW = 1_800_000_000
const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Uses of a session of which only the ID is known, as long ago as `ages` say, in seconds. */
const uses = (sessionId: string, ...ages: number[]): Use[] => ages.map((age) => ({ time: NOW - age, sessionId }))

/** How many uses at the time NOW something's frecency is worth. */
const inUses = (frecency: number): string => (2 ** ((frecency - NOW) / (7 * DAY))).toFixed(2)

test("a use is worth half as much as one that came 7 days later", () => {
  const { session: of } = sumUses([...uses("s:a", 0, 7 * DAY, 14 * DAY), ...uses("s:b", 21 * DAY), ...uses("s:c", -7 * DAY)], {})
  assert.deepEqual(["s:a", "s:b", "s:c"].map(of).map(inUses), ["1.75", "0.13", "2.00"])
  assert.equal(of("s:never"), 0)
})

test("a use less than an hour after the last one that counted doesn't count", () => {
  const count = (...ages: number[]) => Math.round(Number(inUses(sumUses(uses("s:a", ...ages), {}).session("s:a"))) * 10) / 10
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
  })
  assert.equal(inUses(of("s:new")), "1.50")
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
  ], { "s:tree": tree })
  assert.deepEqual(["s:main", "s:tree"].map(session).map(inUses), ["1.00", "1.50"])
  assert.equal(inUses(origin(atlas.origin)), "2.50")
  assert.equal(inUses(origin(notes.origin)), "0.50", "the folder has the project's sessions, too, but they're not of this origin")
  assert.equal(inUses(origin(adhoc("other").origin)), "0.13")
  assert.equal(origin({ kind: "project", project_id: "never" }), 0)
})

test("a use without a launch counts for what the history says that its session was started from", () => {
  const launches = { "s:ended": atlas, "s:new": atlas }
  const { session: of } = sumUses([...uses("s:ended", 0), ...uses("s:new", 7 * DAY), ...uses("s:outside", 14 * DAY)], launches)
  assert.deepEqual(["s:new", "s:outside"].map(of).map(inUses), ["1.50", "0.25"])
})

test("flipping between two sessions is at most one use an hour for each, whoever recorded it", () => {
  // For two hours, the launcher goes from one to the other, and 5 minutes later the last-session key goes back, which knows
  // only IDs. After an hour, they change roles.
  const flips = Array.from({ length: 24 }, (_, n): Use => {
    const [sessionId, launch] = n % 2 ? ["s:a", atlas] as const : ["s:b", notes] as const
    return { time: NOW + n * 5 * MINUTE, sessionId, ...((n % 2 === 1) === n < 12 && { launch }) }
  })
  const { session: of } = sumUses(flips, { "s:a": atlas, "s:b": notes })
  assert.deepEqual(["s:a", "s:b"].map(of).map(inUses).map(Number).map(Math.round), [2, 2])
})

test("a session whose launch isn't known, or not any more, has the uses of its ID", () => {
  const recorded = [...uses("s:a", 0), ...uses("s:a", 7 * DAY).map((use) => ({ ...use, launch: atlas })), ...uses("s:b", 0)]
  const { session: of } = sumUses(recorded, {})
  assert.deepEqual(["s:a", "s:b"].map(of).map(inUses), ["1.50", "1.00"])
  assert.equal(of("toString"), 0)
})

test("the use of a layout isn't one of the session that it was chosen for", () => {
  const { session: of } = sumUses([{ time: NOW - 1, sessionId: "s:a", presetId: "dev" }, ...uses("s:a", 0)], {})
  assert.equal(inUses(of("s:a")), "1.00")
  assert.equal(sumUses([{ time: NOW, sessionId: "s:a", presetId: "dev" }], { "s:a": atlas }).session("s:a"), 0)
})

test("a layout has the uses for which it was chosen, whatever the session and folder, at most one an hour, and they fade as well", () => {
  const chosen = (presetId: string, sessionId: string, age: number): Use => ({ time: NOW - age, sessionId, presetId })
  const { layout: of } = sumUses([
    chosen("dev", "s:a", 0), ...uses("s:a", 0), ...uses("dev", DAY), { ...uses("s:b", 2 * DAY)[0]!, launch: notes },
    chosen("dev", "s:c", 7 * DAY), chosen("docs", "s:d", 7 * DAY + 10 * MINUTE), chosen("dev", "s:b", 7 * DAY + 30 * MINUTE),
  ], {})
  assert.deepEqual(["dev", "docs"].map(of).map(inUses), ["1.50", "0.50"])
  assert.deepEqual(["plain", "toString"].map(of), [0, 0])
})

test("the same uses are always worth the same, whatever their order in the record, and in several folders as in one", () => {
  const { session: of } = sumUses([...uses("s:a", DAY, 100 * DAY), ...uses("s:b", 100 * DAY, DAY), ...uses("s:c", 0)], {})
  assert.equal(of("s:a"), of("s:b"))
  const { session, origin } = sumUses([100, 41, 29, 17, 11, 3].flatMap((days, nth): Use[] => [
    { time: NOW - days * DAY, sessionId: "s:all" }, { time: NOW - days * DAY, sessionId: `s:${nth}`, launch: { ...atlas, root: `/${nth % 3}` } },
  ]), {})
  assert.equal(origin(atlas.origin), session("s:all"))
})

test("one use is worth exactly two of a week earlier, whenever that was and whatever else both were used for", () => {
  const trees = ["/code/atlas", "/code/atlas/fix"].map((root): Launch => ({ ...atlas, root }))
  for (let nth = 0; nth < 1000; nth++) {
    const time = NOW + nth
    const both = [1, 2, 30].map((days) => time - days * DAY - nth * 11)
    const { session, origin } = sumUses([
      ...[time, ...both].map((time) => ({ time, sessionId: "s:a" })),
      ...trees.map((launch) => ({ time: time - 7 * DAY, sessionId: "s:b", launch })),
      ...both.map((time) => ({ time, sessionId: "s:b", launch: { ...atlas, root: "/code/atlas/old" } })),
    ], {})
    assert.equal(session("s:a"), origin(atlas.origin), `${nth}`)
  }
})

test("of two things that were used together since, the one that was used a second later before that comes first", () => {
  const later = (since: number[], before: number) => {
    const { session: of } = sumUses([...uses("s:a", ...since, before), ...uses("s:b", ...since, before - 1)], {})
    return of("s:b") > of("s:a")
  }
  for (let second = 0; second < HOUR; second++) assert.ok(later([0], DAY + second), `${second}`)
  const daily = Array.from({ length: 89 }, (_, days) => days * DAY)
  assert.ok(later(daily, 89 * DAY + 2 * HOUR), "after almost 90 days of daily use")
})

test("what else is used changes nothing, also if that's years ahead by mistake", () => {
  const used = [...uses("s:a", 0, 3 * DAY), ...uses("s:b", 80 * DAY)]
  const alone = sumUses(used, {})
  for (const ahead of [4, 5, HOUR, 50 * 365 * DAY, 5000 * 365 * DAY]) {
    const { session: of } = sumUses([...uses("s:other", -ahead, 0), ...used], {})
    for (const id of ["s:a", "s:b", "s:never"]) assert.equal(of(id), alone.session(id), `${id}, ${ahead} s`)
  }
  assert.ok(alone.session("s:b") > alone.session("s:never"))
})

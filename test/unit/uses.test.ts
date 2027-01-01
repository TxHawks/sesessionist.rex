// The record of uses (src/state/uses.ts), in real temporary directories: reading it, recording arrivals, and making it from
// what earlier versions saved. The Lua action that shares the file is in test/lua/action_test.lua, and both check the same
// example, test/fixtures/uses. The launcher still goes by the order in recent.test.ts.
import assert from "node:assert/strict"
import fs, { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { readUses, recordArrivals, seedUses } from "../../src/state/uses.ts"
import type { Launch } from "../../src/state/uses.ts"
import type { Origin } from "../../src/types.ts"

const EXAMPLE = readFileSync(new URL("../fixtures/uses", import.meta.url), "utf8")
// What the example says.
const [NOTES, FIX, LAST] = [4102444800, 4102448400, 4102531200]
const notes: Launch = {
  origin: { kind: "adhoc", preset_id: "dev", source_dir: "/Users/me/Café", base_name: 'The "notes", 100%' },
  root: "/Users/me/Café",
}
const fix: Launch = { origin: { kind: "project", project_id: "atlas" }, root: "/Users/me/code/atlas/fix" }

const DAY = 24 * 60 * 60

/** A state directory with these files. `path` is the launch history's, which the functions take. */
function scratch(t: { after(fn: () => void): void }, files: Record<string, string> = {}) {
  const root = mkdtempSync("/tmp/sst-uses-")
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const path = join(root, "state/rex/mru.json")
  const at = (name: string) => join(dirname(path), name)
  if (Object.keys(files).length > 0) mkdirSync(dirname(path), { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(at(name), text)
  return { path, at, text: (name = "uses") => readFileSync(at(name), "utf8"), names: () => readdirSync(dirname(path)).sort() }
}

test("the example is read as what it says", (t) => {
  const { path } = scratch(t, { uses: EXAMPLE })
  assert.deepEqual(readUses(path), {
    order: ["session:0000aaaa", "session:0000dddd", "session:0000eeee"],
    uses: [
      { time: LAST, sessionId: "session:0000aaaa" },
      { time: FIX, sessionId: "session:0000dddd", launch: fix },
      { time: NOTES, sessionId: "session:0000aaaa", presetId: "dev" },
      { time: NOTES, sessionId: "session:0000aaaa", launch: notes },
    ],
  })
})

test("recording the arrivals of the example writes its text", (t) => {
  const { path, text, names } = scratch(t, { uses: "session:0000eeee\n" })
  recordArrivals(path, NOTES, [{ sessionId: "session:0000aaaa", launch: notes, presetId: "dev" }])
  recordArrivals(path, FIX, [{ sessionId: "session:0000dddd", launch: fix }])
  recordArrivals(path, LAST, [{ sessionId: "session:0000aaaa" }])
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
})

test("of two arrivals at once, the first one given is the last", (t) => {
  const { path } = scratch(t, { uses: "session:a\nsession:b\n" })
  recordArrivals(path, 1000, [{ sessionId: "session:b" }, { sessionId: "session:c" }])
  assert.deepEqual(readUses(path), {
    order: ["session:b", "session:c", "session:a"],
    uses: [{ time: 1000, sessionId: "session:b" }, { time: 1000, sessionId: "session:c" }],
  })
})

test("every use is saved, however soon after the last one, and the order keeps the last hundred sessions", (t) => {
  const ids = Array.from({ length: 100 }, (_, n) => `session:${n}`)
  const { path } = scratch(t, { uses: `${ids.join("\n")}\n` })
  for (const time of [1000, 1001, 1001]) recordArrivals(path, time, [{ sessionId: "session:5" }])
  recordArrivals(path, 1002, [{ sessionId: "session:new" }])
  const { order, uses } = readUses(path)
  assert.deepEqual(order, ["session:new", "session:5", ...ids.filter((id) => id !== "session:5").slice(0, 98)])
  assert.deepEqual(uses.map(({ time }) => time), [1002, 1001, 1001, 1000])
})

test("uses older than 90 days are dropped by recording, not by reading", (t) => {
  const now = 2_000_000_000
  const kept = `${now - 89 * DAY}\tsession:a\t{"preset_id":"dev"}\n`
  const old = `${now - 91 * DAY}\tsession:a\n`
  const { path, text } = scratch(t, { uses: `session:a\n${kept}${old}` })
  assert.deepEqual(readUses(path).uses.map(({ time }) => time), [now - 89 * DAY, now - 91 * DAY])
  assert.equal(text(), `session:a\n${kept}${old}`)
  recordArrivals(path, now, [{ sessionId: "session:a" }])
  assert.equal(text(), `session:a\n${now}\tsession:a\n${kept}`)
})

test("a use that says something unknown doesn't count, but is carried over", (t) => {
  const unknown = ['{"origin":{"kind":"team"},"root":"/a"}', '{"origin":{"kind":"project","project_id":"a"}}',
    '{"preset_id":5}', '{"later":1}', "null", "{"].map((json) => `1000\tsession:a\t${json}\n`).join("")
  const { path, text } = scratch(t, { uses: `session:a\n${unknown}not a time\tsession:a\n` })
  assert.deepEqual(readUses(path), { order: ["session:a"], uses: [] })
  recordArrivals(path, 1001, [{ sessionId: "session:a" }])
  assert.equal(text(), `session:a\n1001\tsession:a\n${unknown}`)
})

test("a record that can't be read has nothing, and recording leaves it as it is", (t) => {
  const { path, at, text, names } = scratch(t, { uses: EXAMPLE })
  chmodSync(at("uses"), 0o000)
  assert.deepEqual(readUses(path), { order: [], uses: [] })
  recordArrivals(path, LAST, [{ sessionId: "session:a" }])
  chmodSync(at("uses"), 0o600)
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
})

test("a record that can't be saved stays as it was, without an error or a file left behind", (t) => {
  const { path, at, text, names } = scratch(t, { uses: EXAMPLE })
  const rename = t.mock.method(fs, "renameSync", () => { throw new Error("EIO: i/o error") })
  recordArrivals(path, LAST, [{ sessionId: "session:a" }])
  assert.equal(rename.mock.callCount(), 1)
  rename.mock.restore()
  chmodSync(dirname(at("uses")), 0o500)
  recordArrivals(path, LAST, [{ sessionId: "session:a" }])
  chmodSync(dirname(at("uses")), 0o700)
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
})

// ---- Seeding ----

// The example of a UUID v7 in RFC 9562, appendix A.6, and the time that it gives there: 2022-02-22 14:22:22 -05:00.
const V7 = "session:017f22e2-79b0-7cc3-98c4-dc0c0c07398f"
const V7_TIME = 1645557742

const history = (sessions: Record<string, { origin: Origin; preset_id: string; root: string }>) =>
  JSON.stringify({ version: 1, entries: [], sessions })

test("the record is made from the sessions in the history and the order of recent-sessions", (t) => {
  const v4 = V7.replace("-7cc3", "-4cc3")
  const mru = history({
    [V7]: { ...fix, preset_id: "base" }, [v4]: { ...notes, preset_id: "dev" }, "session:1": { ...fix, preset_id: "base" },
  })
  const { path, text, names } = scratch(t, { "mru.json": mru, "recent-sessions": `session:running\n${V7}\n` })
  utimesSync(path, 1_700_000_000, 1_700_000_000.9)
  seedUses(path)
  assert.deepEqual(readUses(path), {
    order: ["session:running", V7], // the other two have ended long ago
    uses: [
      { time: 1_700_000_000, sessionId: "session:1", launch: fix },
      { time: 1_700_000_000, sessionId: v4, launch: notes },
      { time: V7_TIME, sessionId: V7, launch: fix },
    ],
  })
  assert.equal(text("mru.json"), mru)
  assert.deepEqual(names(), ["mru.json", "uses"])
})

test("without anything saved earlier, the record is made without anything in it", (t) => {
  const { path, names } = scratch(t)
  seedUses(path)
  assert.deepEqual(readUses(path), { order: [], uses: [] })
  assert.deepEqual(names(), ["uses"])
})

test("a record that exists isn't made again, even if it's empty or can't be read", (t) => {
  const earlier = { "mru.json": history({ [V7]: { ...fix, preset_id: "base" } }), "recent-sessions": `${V7}\n` }
  for (const uses of ["", EXAMPLE]) {
    const { path, at, text, names } = scratch(t, { ...earlier, uses })
    seedUses(path)
    chmodSync(at("uses"), 0o000)
    seedUses(path)
    chmodSync(at("uses"), 0o600)
    assert.equal(text(), uses)
    assert.deepEqual(names(), ["mru.json", "recent-sessions", "uses"])
  }
})

test("recent-sessions stays until the record is saved", (t) => {
  const { path, text, names } = scratch(t, { "recent-sessions": "session:a\n" })
  const rename = t.mock.method(fs, "renameSync", () => { throw new Error("EIO: i/o error") })
  seedUses(path)
  recordArrivals(path, 1000, [{ sessionId: "session:b" }])
  assert.deepEqual(names(), ["recent-sessions"])
  assert.equal(text("recent-sessions"), "session:a\n")
  rename.mock.restore()
  seedUses(path)
  assert.deepEqual(readUses(path).order, ["session:a"])
  assert.deepEqual(names(), ["uses"])
})

test("an arrival without a record is recorded after the earlier sessions", (t) => {
  const { path, names } = scratch(t, {
    "mru.json": history({ [V7]: { ...fix, preset_id: "base" } }), "recent-sessions": `${V7}\n`,
  })
  recordArrivals(path, V7_TIME + DAY, [{ sessionId: "session:b" }])
  assert.deepEqual(readUses(path), {
    order: ["session:b", V7],
    uses: [{ time: V7_TIME + DAY, sessionId: "session:b" }, { time: V7_TIME, sessionId: V7, launch: fix }],
  })
  assert.deepEqual(names(), ["mru.json", "uses"])
})

test("where the directory can't be made, there's no record and no error", (t) => {
  const { at } = scratch(t, { file: "" })
  const path = join(at("file"), "mru.json")
  seedUses(path)
  recordArrivals(path, 1000, [{ sessionId: "session:a" }])
  assert.deepEqual(readUses(path), { order: [], uses: [] })
})

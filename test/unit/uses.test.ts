// The record of uses (src/state/uses.ts), in real temporary directories: reading it, recording arrivals, and making it from
// what earlier versions saved. The Lua action that shares the file is in test/lua/action_test.lua, and both check the same
// example, test/fixtures/uses. What the order does to home is in catalog-rows.test.ts, and what's recorded when in
// app-controller.test.ts, switch-job.test.ts and launch-flow.test.ts.
import assert from "node:assert/strict"
import { execFileSync, spawn } from "node:child_process"
import fs, {
  chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { readUses, recordArrivals } from "../../src/state/uses.ts"
import type { Launch } from "../../src/state/uses.ts"
import type { Association } from "../../src/types.ts"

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

type Step = "mkdirSync" | "openSync" | "writeFileSync" | "linkSync" | "renameSync" | "rmSync" | "unlinkSync"
/** What puts a file in its place. */
const PUBLISHING: Step[] = ["linkSync", "renameSync"]

/** Do this just before each of these steps, with the paths that the step is about. Returns what ends it. */
function before(t: TestContext, steps: Step[], act: (step: Step, paths: string) => void): () => void {
  const mocks = steps.map((name) => {
    const step = fs[name] as (...args: unknown[]) => unknown
    return t.mock.method(fs, name, (...args: unknown[]) => {
      act(name, args.filter((arg) => typeof arg === "string").join(" "))
      return step(...args)
    })
  })
  return () => mocks.forEach(({ mock }) => mock.restore())
}
const fail = (code = "EIO") => { throw Object.assign(new Error(code), { code }) }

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
  recordArrivals(path, NOTES, "session:0000eeee", { sessionId: "session:0000aaaa", launch: notes, presetId: "dev" })
  recordArrivals(path, FIX, "session:0000aaaa", { sessionId: "session:0000dddd", launch: fix })
  recordArrivals(path, LAST, "session:0000dddd", { sessionId: "session:0000aaaa" })
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
})

test("being in a session that isn't the last arrival is one, recorded before the next", (t) => {
  const { path } = scratch(t, { uses: "session:a\nsession:b\n" })
  recordArrivals(path, 1000, "session:c", { sessionId: "session:b" })
  recordArrivals(path, 1001, "session:a")
  assert.deepEqual(readUses(path), {
    order: ["session:a", "session:b", "session:c"],
    uses: [{ time: 1001, sessionId: "session:a" }, { time: 1000, sessionId: "session:b" }, { time: 1000, sessionId: "session:c" }],
  })
})

test("being in the last arrival changes nothing", (t) => {
  const { path, text } = scratch(t, { uses: "session:a\nsession:b\n1000\tsession:a\n" })
  recordArrivals(path, 2_000_000_000, "session:a")
  assert.equal(text(), "session:a\nsession:b\n1000\tsession:a\n")
})

test("the launch of the session that the user was in comes from the history", (t) => {
  const { path } = scratch(t, { "mru.json": history({ "session:a": { ...fix, preset_id: "base" } }), uses: "session:b\n" })
  recordArrivals(path, 1000, "session:a", { sessionId: "session:b" })
  assert.deepEqual(readUses(path).uses, [{ time: 1000, sessionId: "session:b" }, { time: 1000, sessionId: "session:a", launch: fix }])
})

test("every use is saved, however soon after the last one, and the order keeps the last hundred sessions", (t) => {
  const ids = Array.from({ length: 100 }, (_, n) => `session:${n}`)
  const { path } = scratch(t, { uses: `${ids.join("\n")}\n` })
  recordArrivals(path, 1000, "session:0", { sessionId: "session:5" })
  recordArrivals(path, 1001, "session:5", { sessionId: "session:0" })
  recordArrivals(path, 1001, "session:0", { sessionId: "session:5" })
  recordArrivals(path, 1002, "session:5", { sessionId: "session:new" })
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
  recordArrivals(path, now, "session:b")
  assert.equal(text(), `session:b\nsession:a\n${now}\tsession:b\n${kept}`)
})

test("a use that says something unknown doesn't count, but is carried over", (t) => {
  const unknown = ['{"origin":{"kind":"team"},"root":"/a"}', '{"origin":{"kind":"project","project_id":"a"}}',
    '{"preset_id":5}', '{"later":1}', "null", "{"].map((json) => `1000\tsession:a\t${json}\n`).join("")
  const { path, text } = scratch(t, { uses: `session:a\n${unknown}not a time\tsession:a\n` })
  assert.deepEqual(readUses(path), { order: ["session:a"], uses: [] })
  recordArrivals(path, 1001, "session:b")
  assert.equal(text(), `session:b\nsession:a\n1001\tsession:b\n${unknown}`)
})

test("a record that can't be read has nothing, and recording leaves it as it is", (t) => {
  const { path, at, text, names } = scratch(t, { uses: EXAMPLE })
  chmodSync(at("uses"), 0o000)
  assert.deepEqual(readUses(path), { order: [], uses: [] })
  recordArrivals(path, LAST, "session:a")
  chmodSync(at("uses"), 0o600)
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
})

test("a record that can't be saved stays as it was, without an error or a file left behind", (t) => {
  const { path, at, text, names } = scratch(t, { uses: EXAMPLE })
  const end = before(t, PUBLISHING, () => fail())
  recordArrivals(path, LAST, "session:a")
  end()
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
  chmodSync(dirname(at("uses")), 0o500)
  recordArrivals(path, LAST, "session:a")
  chmodSync(dirname(at("uses")), 0o700)
  assert.equal(text(), EXAMPLE)
  assert.deepEqual(names(), ["uses"])
})

// ---- Seeding ----

// The example of a UUID v7 in RFC 9562, appendix A.6, and the time that it gives there: 2022-02-22 14:22:22 -05:00.
const V7 = "session:017f22e2-79b0-7cc3-98c4-dc0c0c07398f"
const V7_TIME = 1645557742

const history = (sessions: Record<string, Association>) =>
  JSON.stringify({ version: 1, entries: [], sessions })

test("the record is made from the sessions in the history and the order of recent-sessions", (t) => {
  const v4 = V7.replace("-7cc3", "-4cc3")
  const mru = history({
    [V7]: { ...fix, preset_id: "base" }, [v4]: { ...notes, preset_id: "dev" }, "session:1": { ...fix, preset_id: "base" },
  })
  const { path, text, names } = scratch(t, { "mru.json": mru, "recent-sessions": `session:running\n${V7}\n` })
  utimesSync(path, 1_700_000_000, 1_700_000_000.9)
  recordArrivals(path, 1_800_000_000, "session:running") // the last arrival, so that's nothing new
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

test("without anything saved earlier, the record starts with the first arrival", (t) => {
  const { path, names } = scratch(t)
  assert.deepEqual(readUses(path), { order: [], uses: [] })
  recordArrivals(path, 1000, "session:a")
  assert.deepEqual(readUses(path), { order: ["session:a"], uses: [{ time: 1000, sessionId: "session:a" }] })
  assert.deepEqual(names(), ["uses"])
})

test("a record that exists isn't made again, even if it's empty or can't be read", (t) => {
  const earlier = { "mru.json": history({ [V7]: { ...fix, preset_id: "base" } }), "recent-sessions": `${V7}\n` }
  const { path, at, text, names } = scratch(t, { ...earlier, uses: "" })
  chmodSync(at("uses"), 0o000)
  recordArrivals(path, 1000, "session:a")
  chmodSync(at("uses"), 0o600)
  assert.equal(text(), "")
  recordArrivals(path, 1000, "session:a")
  assert.equal(text(), "session:a\n1000\tsession:a\n")
  assert.deepEqual(names(), ["mru.json", "recent-sessions", "uses"])
})

test("recent-sessions stays until the record is saved", (t) => {
  const { path, text, names } = scratch(t, { "recent-sessions": "session:a\n" })
  const end = before(t, PUBLISHING, () => fail())
  recordArrivals(path, 1000, "session:b")
  assert.deepEqual(names(), ["recent-sessions"])
  assert.equal(text("recent-sessions"), "session:a\n")
  end()
  recordArrivals(path, 1000, "session:b")
  assert.deepEqual(readUses(path).order, ["session:b", "session:a"])
  assert.deepEqual(names(), ["uses"])
})

test("an arrival without a record is recorded after the earlier sessions", (t) => {
  const { path, names } = scratch(t, {
    "mru.json": history({ [V7]: { ...fix, preset_id: "base" } }), "recent-sessions": `${V7}\n`,
  })
  recordArrivals(path, V7_TIME + DAY, "session:b")
  assert.deepEqual(readUses(path), {
    order: ["session:b", V7],
    uses: [{ time: V7_TIME + DAY, sessionId: "session:b" }, { time: V7_TIME, sessionId: V7, launch: fix }],
  })
  assert.deepEqual(names(), ["mru.json", "uses"])
})

const EARLIER = { "mru.json": history({ [V7]: { ...fix, preset_id: "base" } }), "recent-sessions": `${V7}\nsession:old\n` }

for (const links of [true, false]) {
  const where = links ? "" : ", also on a disk without hard links"

  test(`of launchers that open at the same moment, each keeps the earlier sessions and the other's arrival${where}`, (t) => {
    // One of them does all that it does before the first step of the other, or before the second, and so on.
    let steps = Infinity
    for (let nth = 0; nth < steps; nth++) {
      const { path, names } = scratch(t, EARLIER)
      let step = 0
      let at: Step | undefined
      let other = false
      const end = before(t, ["mkdirSync", "openSync", "writeFileSync", "rmSync", "unlinkSync", ...PUBLISHING], (name) => {
        if (!other && step++ === nth) {
          at = name
          other = true
          recordArrivals(path, V7_TIME + DAY, "session:b")
          other = false
        }
        if (!links && name === "linkSync") fail("ENOTSUP")
      })
      recordArrivals(path, V7_TIME + DAY, "session:a")
      end()
      steps = step
      // Without links, what's saved at the very moment of a save is lost, as always, but never the earlier sessions.
      const kept = !links && at === "renameSync" ? ["session:a"] : ["session:a", "session:b"]
      const { order, uses } = readUses(path)
      assert.deepEqual([order.slice(0, -2).sort(), order.slice(-2)], [kept, [V7, "session:old"]], `step ${nth}, ${at}`)
      assert.deepEqual(uses.map(({ sessionId }) => sessionId).sort(), [V7, ...kept], `step ${nth}, ${at}`)
      assert.deepEqual(names(), ["mru.json", "uses"], `step ${nth}, ${at}`)
    }
    assert.ok(steps > 5)
  })
}

test("a temporary file that can't be deleted keeps nothing from being recorded, nor recent-sessions from being deleted", (t) => {
  const { path, names } = scratch(t, EARLIER)
  const end = before(t, ["rmSync", "unlinkSync"], (_, paths) => { if (paths.includes(".tmp-")) fail("EPERM") })
  recordArrivals(path, V7_TIME + DAY, "session:a")
  end()
  assert.deepEqual(readUses(path).order, ["session:a", V7, "session:old"])
  assert.deepEqual(names().filter((name) => !name.includes(".tmp-")), ["mru.json", "uses"])
})

for (const [what, make] of [
  ["a link that leads nowhere", (path: string) => symlinkSync("gone", path)],
  ["a pipe", (path: string) => void execFileSync("mkfifo", [path])],
] as const) {
  test(`${what} in place of the record is left as it is: nothing waits for it, and nothing is recorded`, (t) => {
    const { path, at, text, names } = scratch(t, { "recent-sessions": "session:a\n" })
    make(at("uses"))
    // Whoever does wait for the pipe gets an empty record after a second, and the test fails.
    const release = spawn("/bin/sh", ["-c", `while sleep 1 && [ -p "$1" ]; do : >"$1"; done`, "sh", at("uses")], { stdio: "ignore" })
    t.after(() => release.kill())
    const before = lstatSync(at("uses"))
    assert.deepEqual(readUses(path), { order: [], uses: [] })
    recordArrivals(path, 1000, "session:b")
    assert.deepEqual([lstatSync(at("uses")).ino, lstatSync(at("uses")).mode], [before.ino, before.mode])
    assert.equal(text("recent-sessions"), "session:a\n")
    assert.deepEqual(names(), ["recent-sessions", "uses"])
  })
}

test("where the directory can't be made, there's no record and no error", (t) => {
  const { at } = scratch(t, { file: "" })
  const path = join(at("file"), "mru.json")
  recordArrivals(path, 1000, "session:a")
  assert.deepEqual(readUses(path), { order: [], uses: [] })
})

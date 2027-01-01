// The order in which sessions were last used (src/state/recent.ts), in real temporary directories. What it does to home is in
// catalog-rows.test.ts and app-controller.test.ts, when a switch counts in switch-job.test.ts and launch-flow.test.ts, and
// the Lua action that shares the file in test/lua/action_test.lua.
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { readRecent, recordRecent } from "../../src/state/recent.ts"

/** The path of a launch history in a directory that doesn't exist yet. */
function scratch(t: { after(fn: () => void): void }) {
  const root = mkdtempSync("/tmp/sst-recent-")
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return join(root, "state/rex/mru.json")
}

test("the last used session comes first, and each is there once", (t) => {
  const state = scratch(t)
  assert.deepEqual(readRecent(state), [])
  recordRecent(state, ["session:a"])
  recordRecent(state, ["session:b", "session:a"])
  recordRecent(state, ["session:c", "session:b"])
  recordRecent(state, ["session:a"])
  assert.deepEqual(readRecent(state), ["session:a", "session:c", "session:b"])
  // The Lua action reads this, too.
  assert.equal(readFileSync(join(dirname(state), "recent-sessions"), "utf8"), "session:a\nsession:c\nsession:b\n")
  assert.deepEqual(readdirSync(dirname(state)), ["recent-sessions"])
})

test("only the last hundred are kept", (t) => {
  const state = scratch(t)
  const ids = Array.from({ length: 100 }, (_, n) => `session:${n}`)
  recordRecent(state, ids)
  recordRecent(state, ["session:new", "session:5"])
  assert.deepEqual(readRecent(state), ["session:new", "session:5", ...ids.filter((id) => id !== "session:5").slice(0, 98)])
})

test("where it can't be read or saved there is no order, no error and nothing left behind", (t) => {
  const state = scratch(t)
  mkdirSync(join(dirname(state), "recent-sessions/taken"), { recursive: true })
  recordRecent(state, ["session:a"])
  assert.deepEqual(readRecent(state), [])
  assert.deepEqual(readdirSync(dirname(state)), ["recent-sessions"])

  const inFile = join(dirname(state), "file/mru.json")
  writeFileSync(dirname(inFile), "")
  recordRecent(inFile, ["session:a"])
  assert.deepEqual(readRecent(inFile), [])
})

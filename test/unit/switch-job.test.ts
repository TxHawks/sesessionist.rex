// The switch job: one request to a stand-in rex, and what it earns in real files: a place in the history, and in the order of
// the sessions last used.
import assert from "node:assert/strict"
import fs, { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { readRecent } from "../../src/state/recent.ts"
import { runSwitchJob } from "../../src/switch/job.ts"
import type { SwitchPayload } from "../../src/switch/job.ts"
import type { Origin, StateDoc } from "../../src/types.ts"
import { writeProgram } from "../support/stand-in.ts"

const TARGET = "session:☀ $(touch pwned) target"
const HOST = "session:host"
const project = (project_id: string): Origin => ({ kind: "project", project_id })
const ATLAS = project("atlas")
const TOPIC: Origin = { kind: "adhoc", preset_id: "dev", source_dir: "/src/bare", base_name: "topic" }
const SESSIONS = { [TARGET]: { root: "/src/topic", preset_id: "dev", origin: TOPIC } }

/** A stand-in rex that logs its arguments, one per line, and then runs `reply`. */
function scratch(t: { after(fn: () => void): void }, reply = "echo '{\"ignored\":true}'") {
  const root = mkdtempSync("/tmp/sst-switch-")
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const at = (...parts: string[]) => join(root, ...parts)
  writeProgram(at("rex"), `printf '%s\\n' "$@" >>'${at("calls")}'\n${reply}\n`)
  const state = { path: at("state/mru.json") }
  mkdirSync(at("state"))
  const payload: SwitchPayload = { rex: { server: "unix:///x", client: "client:1", bin: at("rex") }, sessionId: TARGET, hostSession: HOST, origin: TOPIC, state }
  return {
    payload, state,
    // As a job gets it: through a JSON file.
    run: (changes: Partial<SwitchPayload> = {}) => runSwitchJob(JSON.parse(JSON.stringify({ ...payload, ...changes }))),
    calls: () => readFileSync(at("calls"), "utf8").trimEnd().split("\n"),
    write: (doc: Partial<StateDoc>) =>
      writeFileSync(state.path, JSON.stringify({ version: 1, entries: [], sessions: {}, ...doc })),
    recent: () => readRecent(state.path),
    read: () => JSON.parse(readFileSync(state.path, "utf8")) as StateDoc,
  }
}

const REQUEST = ["--autostart=false", "--server", "unix:///x", "-C", "client:1", "do", "session.select", `session_id=${TARGET}`]

test("an accepted switch asks once, for the invoking client, and promotes the session's origin", async (t) => {
  const { run, calls, write, read, recent } = scratch(t)
  write({ entries: [ATLAS, TOPIC], sessions: SESSIONS })
  assert.deepEqual(await run(), { status: "accepted" })
  assert.deepEqual(recent(), [TARGET, HOST])
  assert.deepEqual(calls(), REQUEST)
  assert.deepEqual(read(), { version: 1, entries: [TOPIC, ATLAS], sessions: SESSIONS })
})

test("the origin goes into the history of that moment, even if it was evicted or removed there", async (t) => {
  const { run, write, read } = scratch(t)
  const newer = Array.from({ length: 15 }, (_, n) => project(`${n}`))
  write({ entries: newer, sessions: SESSIONS })
  await run()
  assert.deepEqual(read().entries, [TOPIC, ...newer.slice(0, 14)])
})

test("a session of unknown origin is switched to without touching history, but its use counts", async (t) => {
  const { run, calls, recent, state } = scratch(t)
  assert.deepEqual(await run({ origin: undefined }), { status: "accepted" })
  assert.deepEqual(calls(), REQUEST)
  assert.deepEqual(readdirSync(dirname(state.path)), ["recent-sessions"])
  assert.deepEqual(recent(), [TARGET, HOST])
})

test("a switch that isn't accepted isn't repeated or recorded, and Rex's reason is kept", async (t) => {
  const failures: [reply: string, status: string, error: string][] = [
    ["echo 'Error: client timed out (status=504 code=timeout)' >&2; exit 1", "unconfirmed",
      "Error: client timed out (status=504 code=timeout)\nrex exit 1; the switch was not retried."],
    ["echo 'Error: no such session (status=404 code=session_not_found)' >&2; exit 1", "gone",
      "Error: no such session (status=404 code=session_not_found)\nrex exit 1; the switch was not retried."],
    ["exit 9", "unconfirmed", "rex exit 9; the switch was not retried."],
    ["kill -KILL $$", "unconfirmed", "rex signal 9; the switch was not retried."],
  ]
  for (const [reply, status, error] of failures) {
    const { run, calls, state, write, read, recent } = scratch(t, reply)
    write({ entries: [ATLAS, TOPIC] })
    assert.deepEqual(await run(), { status, error })
    assert.deepEqual(calls(), REQUEST)
    assert.deepEqual(read().entries, [ATLAS, TOPIC], state.path)
    assert.deepEqual(recent(), [])
  }
})

test("a save that fails after an accepted switch is reported as such", async (t) => {
  const { run, calls, state } = scratch(t)
  mkdirSync(state.path)
  const { status, notice, error } = await run()
  assert.equal(status, "history-unsaved")
  assert.equal(notice, undefined)
  assert.match(error!, /^Couldn't read or verify the existing session state, so it was left untouched\.\n/)
  assert.deepEqual(calls(), REQUEST)
})

test("a damaged state file is replaced, with a notice that names its backup", async (t) => {
  const { run, state, read } = scratch(t)
  writeFileSync(state.path, "{damaged")
  const { status, notice, damaged } = await run()
  assert.deepEqual([status, damaged], ["accepted", true])
  assert.equal(readFileSync(/^Backup: (.+)$/m.exec(notice!)![1]!, "utf8"), "{damaged")
  assert.deepEqual(read().entries, [TOPIC])
})

test("a notice about anything else doesn't say that the state was damaged", async (t) => {
  const { run, state, write } = scratch(t)
  write({ entries: [ATLAS] })
  const [directory, moved] = [dirname(state.path), `${dirname(state.path)}-moved`]
  const rename = fs.renameSync
  t.mock.method(fs, "renameSync", (from: string, to: string) => {
    if (to.endsWith("/mru.json")) rename(directory, moved)
    rename(from, to)
  })
  assert.deepEqual(await run(), {
    status: "accepted", otherNotice: true,
    notice: `${directory} was moved or replaced during the save. This change is in the directory that was there before.`,
  })
  assert.deepEqual(JSON.parse(readFileSync(join(moved, "mru.json"), "utf8")).entries, [TOPIC, ATLAS])
})

test("a first save by a switch starts a history with the session's origin", async (t) => {
  const { run, state, read } = scratch(t)
  await run()
  assert.deepEqual(read(), { version: 1, entries: [TOPIC], sessions: {} })
  assert.deepEqual(readdirSync(dirname(state.path)).sort(), ["mru.json", "recent-sessions"])
})

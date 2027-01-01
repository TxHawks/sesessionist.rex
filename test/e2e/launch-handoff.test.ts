// What follows a created session: the focus and the switch to it, and a history that couldn't be saved. The bundle in a PTY,
// detached jobs, the stand-in rex, a real state file.
// Covers B10, B12-B14 and A13. Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { SESSIONS } from "../support/fixture.ts"
import {
  LIST, CREATED, FOCUS, SWITCH, BLOCKED, atlas, other, launcher, text, flat, says, dismissed,
} from "../support/launch-pane.ts"

// ---- Handoff --------------------------------------------------------------------

test("arrow and Alt keys keep waiting for a pending focus request", async (t) => {
  const { fx, select, requests } = launcher(t)
  const focusing = fx.hold("focus")
  const app = await select()
  app.press("enter")
  await app.waitFor("Waiting for first-pane focus.")
  assert.ok(says(BLOCKED)(app.screen()))
  app.press("down")
  app.press("alt+m")
  app.write("r")
  await focusing.release()
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, SWITCH])
})

test("dismissing a pending focus request stops the switch, not the focus or the record", async (t) => {
  for (const key of ["esc", "ctrl+c"]) {
    const { fx, select, readState, requests, target } = launcher(t)
    const focusing = fx.hold("focus")
    const app = await select()
    app.press("enter")
    await app.waitFor("Waiting for first-pane focus.")
    app.press(key)
    assert.equal(await app.waitExit(), 0)
    assert.deepEqual(requests(), [LIST, LIST, "create"], "it waited for the reply, or took the focus back")
    await focusing.release()
    assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS])
    assert.equal(target().focus, "block:created-1-0-0")
    assert.equal(fx.selected(), undefined)
    assert.deepEqual(readState().entries, [atlas])
  }
})

test("a refused focus is retried with the same IDs, without recording the launch again", async (t) => {
  const { fx, work, select, writeState, readState, requests } = launcher(t)
  fx.setFlag("deny-focus")
  const app = await select()
  app.press("enter")
  const refusal = flat(await app.waitFor("r retry | ↵ esc dismiss"))
  assert.ok(refusal.includes(`Session created (${CREATED} at ${work}); couldn't focus its first pane. Error: block not available`), refusal)
  // A second launch event would bring back the entry that's cleared here.
  const cleared = { ...readState(), entries: [] }
  writeState(cleared)
  fx.clearFlag("deny-focus")
  app.press("r")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, LIST, FOCUS, SWITCH])
  assert.deepEqual(readState(), cleared)
})

test("a session that's gone before the retry isn't replaced by one of the same name", async (t) => {
  const { fx, select, readState, requests } = launcher(t)
  fx.setFlag("deny-focus")
  const app = await select()
  app.press("enter")
  await app.waitFor("r retry")
  fx.setSessions([SESSIONS[0]!, { session_id: "session:2", label: "☀ Atlas" }])
  app.press("r")
  const gone = flat(await app.waitFor(says(`That session is no longer running (${CREATED}). Nothing was recreated or substituted.`)))
  assert.ok(!gone.includes("r retry"), gone)
  await dismissed(app)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, LIST])
  assert.deepEqual(readState().entries, [atlas])
})

test("a session that ends before the switch keeps its record", async (t) => {
  const { fx, select, readState, requests } = launcher(t)
  fx.setFlag("vanish-before-switch")
  const app = await select()
  app.press("enter")
  const gone = flat(await app.waitFor(says(`no longer running (${CREATED})`)))
  assert.ok(gone.includes("couldn't switch to it.") && gone.endsWith("esc dismiss") && !gone.includes("r retry"), gone)
  await dismissed(app)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, SWITCH])
  assert.deepEqual(readState().entries, [atlas])
})

// ---- History that couldn't be saved ---------------------------------------------------

const UNSAVED = "Session created; history could not be saved. Its session metadata could not be saved either. Project: atlas Layout: dev"

test("an unanswered switch isn't repeated, and says how to go on, with the save warning", async (t) => {
  const { fx, select, stateFile, requests } = launcher(t)
  fs.mkdirSync(stateFile, { recursive: true })
  fx.setFlag("switch-error", "Error: client timed out (status=504 code=timeout)\n")
  const app = await select()
  app.press("enter")
  const screen = flat(await app.waitFor(says("switch request not confirmed")))
  for (const part of ["Error: client timed out", "Check that Remote Control is on in Rex Settings → General.",
    "reopen the launcher and select the running session.", UNSAVED]) assert.ok(screen.includes(part), `${part}\n${screen}`)
  assert.ok(screen.endsWith("esc dismiss") && !screen.includes("r retry"), screen)
  app.write("r")
  await dismissed(app)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, SWITCH])
})

test("a save warning stays through a refused focus, until it has been read", async (t) => {
  const { fx, select, stateFile, writeState, requests } = launcher(t)
  writeState({ entries: [other] })
  const before = fs.readFileSync(stateFile)
  fs.chmodSync(stateFile, 0o444)
  fx.setFlag("deny-focus")
  const app = await select()
  app.press("enter")
  const refusal = flat(await app.waitFor("r retry"))
  assert.ok(refusal.includes(UNSAVED) && refusal.includes("Couldn't write the session state"), refusal)
  // Retry is for the focus, never for the save.
  fs.chmodSync(stateFile, 0o600)
  fx.clearFlag("deny-focus")
  app.press("r")
  const accepted = flat(await app.waitFor(says(`Focus and app-switch requests accepted for ${CREATED}`)))
  assert.ok(accepted.includes(UNSAVED) && !accepted.includes("r retry"), accepted)
  assert.equal(fx.selected(), CREATED)
  await dismissed(app)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, LIST, FOCUS, SWITCH])
  assert.deepEqual(fs.readFileSync(stateFile), before)
})

test("a session list that fails before the focus retry ends the handoff, with the save warning", async (t) => {
  const { fx, select, stateFile, requests } = launcher(t)
  fs.mkdirSync(stateFile, { recursive: true })
  fx.setFlag("deny-focus")
  const app = await select()
  app.press("enter")
  await app.waitFor("r retry")
  fx.setFlag("list-error")
  app.press("r")
  const screen = flat(await app.waitFor("Couldn't list running sessions"))
  assert.ok(screen.includes(UNSAVED) && !screen.includes("r retry"), screen)
  await dismissed(app)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, LIST])
})

test("a damaged state is backed up by the launch, which stops to say so only if home hadn't", async (t) => {
  for (const warned of [true, false]) {
    const { select, stateFile, writeState, readState } = launcher(t)
    const damaged = '{"version": 29, "future": true}\n'
    if (warned) writeState(damaged)
    const app = await select()
    assert.equal(text(app).includes("Ignoring damaged"), warned)
    if (!warned) writeState(damaged)
    app.press("enter")
    if (!warned) {
      const notice = flat(await app.waitFor("Focus and app-switch requests accepted"))
      assert.match(notice, /Previous session state was damaged or incompatible\. Backup: .*mru\.json\.damaged\./)
      await dismissed(app)
    } else {
      assert.equal(await app.waitExit(), 0)
    }
    const [backup] = fs.readdirSync(path.dirname(stateFile)).filter((name) => name.includes(".damaged."))
    assert.equal(fs.readFileSync(path.join(path.dirname(stateFile), backup!), "utf8"), damaged)
    assert.deepEqual([readState().entries, Object.keys(readState().sessions)], [[atlas], [CREATED]])
  }
})

// The launch flow after its request: what Rex answers, what the job leaves, what the history's save says, with a scripted
// user instead of screens. Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { test } from "node:test"
import { createReceiptListener } from "../../src/startup/receipt.ts"
import { readRecent } from "../../src/state/recent.ts"
import { HOST_SESSION } from "../support/fixture.ts"
import { assertLeft, usurped, writeUntidyRex } from "../support/jobs.ts"
import { movedDuringSave } from "../support/state.ts"
import { REX, MAIN, CREATED, scratch, launched } from "../support/launch-flow.ts"

test("without the creation lock, Rex isn't asked anything", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  context.rex.server = "tcp://elsewhere" // the stand-in would refuse it too, but it would have been asked
  const { errors } = await run(atlas, ["back"])
  assert.match(errors[0]!.text, /^Couldn't launch project atlas\.\nREX_SERVER must name the local unix server/)
  assert.deepEqual(errors[0]!.actions, ["back", "retry"])
  assert.deepEqual(fx.calls(), [])
})

test("a job that couldn't start requested nothing; one that got lost may have", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  context.jobs.argv0 = ["/no/such/runtime"]
  const { errors, ending } = await run(atlas, ["back"])
  assert.deepEqual([errors[0]!.text, errors[0]!.actions, ending.end],
    ["Couldn't launch project atlas.\nCouldn't run /no/such/runtime.", ["back", "retry"], "back"])
  context.jobs.argv0 = ["/bin/sh", "-c", "echo crashed >&2; exit 3"]
  const lost = (await run(atlas)).ending
  assert.ok(lost.end === "fail" && /^New session state unknown;[^]*\(exit 3\)\.\ncrashed$/.test(lost.text), JSON.stringify(lost))
  assert.deepEqual(fx.calls().map(({ args }) => args[2]), ["session.list", "session.list"])
})

test("a result in a directory that replaced the job's isn't believed: the outcome is unknown", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  const { argv0 } = context.jobs
  const running = fx.path("running")
  const planted = () => {
    const [name, ...others] = readdirSync(context.jobs.dir)
    assert.deepEqual(others, [])
    const dir = fx.path("jobs", name!)
    assert.deepEqual(readdirSync(dir), ["result.json"])
    return dir
  }
  const lost = (dir: string) => `The job directory was removed or replaced: ${dir}\nThe request may or may not have been carried out.`

  writeFileSync(running, "")
  const created = { kind: "created", session_id: "session:planted", first_block: "block:planted", saved: {} }
  context.jobs.argv0 = ["/bin/sh", "-c", usurped(created, running)]
  const creation = await run(atlas)
  assert.deepEqual(creation.ending, { end: "fail", code: 1, text: "New session state unknown; Retry if needed.\n" +
    `Retry unavailable: the earlier request may still be running.\n${lost(planted())}` })
  assert.deepEqual(creation.errors, [], "a Retry was offered")
  assert.deepEqual(fx.calls().map(({ args }) => args[2]), ["session.list"])

  // The same for the focus request of a session that was really created: no Retry, and no switch.
  rmSync(context.jobs.dir, { recursive: true })
  const job = argv0.map((part) => `'${part}'`).join(" ")
  context.jobs.argv0 = ["/bin/sh", "-c", `if /usr/bin/grep -q '"kind":"create"' "$2"; then exec ${job} job "$1" "$2"; fi` +
    usurped({ code: 0, stdout: "", stderr: "" }, running)]
  const focus = await run(atlas)
  assert.ok(focus.ending.end === "fail", JSON.stringify(focus.ending))
  assert.equal(focus.ending.text, `Session created (${CREATED} at ${fx.path("work")}); focus request acceptance unconfirmed.\n` +
    `${lost(planted())}\nRetry unavailable: the earlier request may still be running.`)
  assert.deepEqual(focus.errors, [], "a Retry was offered")
  assert.deepEqual(fx.calls().map(({ args }) => args[2]), ["session.list", "session.list", "session.create"])
  rmSync(running)
})

test("a launch says what each of its jobs left behind, and still goes through", async (t) => {
  const { fx, context, work, run, adhoc, readState } = scratch(t)
  const { dir } = context.jobs
  context.rex.bin = writeUntidyRex(fx.path("bin/untidy-rex"), dir, REX)
  const done = await run(adhoc(work))
  assert.ok(done.ending.end === "fail", JSON.stringify(done.ending))
  const accepted = done.ending.text.split("\n")
  assert.equal(accepted.pop(), `Focus and app-switch requests accepted for ${CREATED} at ${work}.`)
  assertLeft(dir, accepted, 3) // the creation, the focus and the switch
  assert.equal(fx.selected(), CREATED)
  assert.deepEqual(Object.keys(readState().sessions), [CREATED])

  fx.setFlag("switch-error", "no such luck")
  const { ending } = await run(adhoc(work, { baseName: "Another" }))
  assert.ok(ending.end === "fail", JSON.stringify(ending))
  const unconfirmed = ending.text.split("\n")
  assert.deepEqual(unconfirmed.slice(0, 2), [`Session created (session:created-2 at ${work}); switch request not confirmed.`, "no such luck"])
  assertLeft(dir, unconfirmed.slice(-3), 3)

  fx.setFlag("create-error", "Error: too many sessions (status=409 code=conflict)")
  const refused = (await run(adhoc(work, { baseName: "A third" }))).errors[0]!.text.split("\n")
  assert.ok(refused.some((line) => line.includes("too many sessions")), refused.join("\n"))
  assertLeft(dir, refused.slice(-1), 1)
})

test("a session without a first pane is recorded and reported, not handed off", async (t) => {
  const { fx, work, run, atlas, readState } = scratch(t)
  fx.setFlag("create-unknown", { code: 0, stdout: JSON.stringify({ session_id: "session:bare", initial_windows: [] }) })
  assert.deepEqual((await run(atlas)).ending,
    { end: "fail", code: 1, text: `Session created (session:bare at ${work}); no first pane ID returned for focus.` })
  assert.deepEqual(Object.keys(readState().sessions), ["session:bare"])
  assert.deepEqual(fx.calls().map(({ args }) => args[0]), ["api", "api"])
})

test("a session that ended before the switch is reported with its unsaved history", async (t) => {
  const { fx, context, work, run, atlas } = scratch(t)
  mkdirSync(context.state.path)
  fx.setFlag("vanish-before-switch")
  const { ending } = await run(atlas)
  assert.ok(ending.end === "fail" && ending.code === 1, JSON.stringify(ending))
  assert.ok(ending.text.startsWith(`Session created (${CREATED} at ${work}); couldn't switch to it.\n` +
    `That session is no longer running (${CREATED}). Nothing was recreated or substituted.\nSession created; history could not be saved.`), ending.text)
  assert.deepEqual(readRecent(context.state.path), [], "the switch counts as a use")
})

test("whatever a save has to say stops the launcher and isn't called damage; damage only stops it if home hadn't warned", async (t) => {
  const { context, damage, work, run, adhoc } = scratch(t)
  const { path } = context.state
  let count = 0
  const launchAfter = async (warned: boolean) => {
    Object.assign(damage, { warned, reports: 0 })
    const { ending } = await run(adhoc(work, { baseName: `Take ${++count}` }))
    return { ending, reports: damage.reports, accepted: `Focus and app-switch requests accepted for session:created-${count} at ${work}.` }
  }

  const [state, moved] = [dirname(path), `${dirname(path)}-moved`]
  const { argv0 } = context.jobs
  context.jobs.argv0 = [process.execPath, "--import", movedDuringSave(state, moved), MAIN]
  writeFileSync(path, JSON.stringify({ version: 1, entries: [], sessions: {} }))
  for (const warned of [false, true]) {
    const { ending, reports, accepted } = await launchAfter(warned)
    assert.deepEqual(ending, { end: "fail", code: 1, text: `${state} was moved or replaced during the save. ` +
      `This change is in the directory that was there before.\n${accepted}` })
    assert.equal(reports, 0, "it was reported as damage")
    rmSync(state, { recursive: true }) // made again for the order of the sessions last used
    renameSync(moved, state)
  }

  context.jobs.argv0 = argv0
  for (const warned of [false, true]) {
    writeFileSync(path, "{damaged")
    const { ending, reports, accepted } = await launchAfter(warned)
    assert.equal(reports, 1)
    if (warned) assert.deepEqual(ending, launched)
    else assert.ok(ending.end === "fail" && ending.text.startsWith("Previous session state was damaged or incompatible.\nBackup: ")
      && ending.text.endsWith(`\n${accepted}`), JSON.stringify(ending))
  }
})

test("the Startup command hears of the switch, and a retained warning doesn't undo it", async (t) => {
  const { fx, context, work, run, atlas, adhoc } = scratch(t)
  const listener = await createReceiptListener("/tmp")
  t.after(() => listener.close())
  context.startup = { notifySocket: listener.path }
  assert.deepEqual((await run(atlas)).ending, launched)
  const receipt = { source: HOST_SESSION, sender: "block:fixture-launcher", target: CREATED }
  assert.deepEqual(await listener.next(), receipt)

  mkdirSync(fx.path("not-a-file"))
  context.state.path = fx.path("not-a-file")
  const { ending: unsaved, hints } = await run(adhoc(work))
  assert.match(hints.at(-1)!, /^Session created \(session:created-2 at .*\)\.\nWaiting for app switch\.\nSession created; history could not be saved\./)
  assert.ok(unsaved.end === "fail" && unsaved.code === 0, JSON.stringify(unsaved))
  assert.match(unsaved.text, new RegExp("^Session created; history could not be saved\\.\nIts session metadata could not be saved either\\.\n" +
    `Ad-hoc launch: One off from ${work}\nLayout: dev\n[^]*\nFocus and app-switch requests accepted for session:created-2 at ${work}\\.$`))
  assert.deepEqual(await listener.next(), { ...receipt, target: "session:created-2" })

  listener.close()
  const unheard = (await run(adhoc(work, { baseName: "Third" }))).ending
  assert.ok(unheard.end === "fail" && unheard.code === 1, JSON.stringify(unheard))
  assert.match(unheard.text, /^Switch accepted; could not notify the startup host\. It will stay open\.\nSession created; history/)
  assert.equal(fx.selected(), "session:created-3")
})

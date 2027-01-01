// The switch flow in the real controller on a test screen, with real detached jobs (this program from source) and a
// stand-in rex. test/e2e/switch.test.ts has the flows from home; here are the parts that home doesn't reach. What a job
// leaves behind is told to a scripted user instead, line by line.
// Covers A80-A82, A87-A89, B38 (the re-verification), B49/B51 (the launcher's half of the startup handoff), and that a
// job's files that can't be removed are said (review-round3, Core #3).
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi, AppContext } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import { Refusal } from "../../src/git/run.ts"
import { createReceiptListener } from "../../src/startup/receipt.ts"
import { SWITCH_GUIDANCE, completeHandoff, switchToRunning } from "../../src/switch/flow.ts"
import type { SwitchResult } from "../../src/switch/job.ts"
import type { Origin } from "../../src/types.ts"
import { runFeature } from "../support/app.ts"
import { assertLeft, usurped, writeUntidyRex } from "../support/jobs.ts"
import { writeProgram } from "../support/stand-in.ts"
import { frontOf } from "../support/sheet.ts"
import { movedDuringSave } from "../support/state.ts"

const HOST = "session:host"
const TARGET = "session:1"
const ATLAS: Origin = { kind: "project", project_id: "atlas" }
const LIST = "api call session.list"
const FOCUS = `focus -s ${HOST} block:work`
const SWITCH = `do session.select session_id=${TARGET}`
const MAIN = new URL("../../src/main.ts", import.meta.url).pathname

function scratch(t: { after(fn: () => void): void }) {
  const root = mkdtempSync("/tmp/sst-flow-")
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const at = (...parts: string[]) => join(root, ...parts)
  writeFileSync(at("calls"), "")
  const list = (...ids: string[]) =>
    writeFileSync(at("list.json"), JSON.stringify({ sessions: ids.map((session_id) => ({ session_id, label: "twin" })) }))
  list(HOST, TARGET, "session:2")
  writeProgram(at("rex"), `shift 5
echo "$*" >>'${at("calls")}'
[ "$1" != api ] || cat '${at("list.json")}'
[ "$1" != do ] || [ ! -e '${at("refusal")}' ] || { cat '${at("refusal")}' >&2; exit 1; }
`)
  mkdirSync(at("state"))
  const context: AppContext = {
    env: process.env, home: root, rex: { server: "unix:///x", client: "client:1", bin: at("rex") },
    definitions: { version: 1, presets: {}, projects: {} },
    state: { path: at("state/mru.json") },
    jobs: { dir: at("jobs"), argv0: [process.execPath, MAIN] },
    hostSession: HOST, returnBlock: "block:work", launcherBlock: "block:launcher",
  }
  writeFileSync(context.state.path, JSON.stringify({
    version: 1, entries: [], sessions: { [TARGET]: { root: "/src/atlas", preset_id: "dev", origin: ATLAS } },
  }))
  return { at, context, list, calls: () => readFileSync(at("calls"), "utf8").split("\n").filter(Boolean) }
}

/** What an error says, which must offer nothing but Dismiss. */
function onlyDismissible(screen: string): string {
  const lines = screen.split("\n").filter(Boolean)
  assert.equal(lines.pop(), "↵ esc dismiss", screen)
  return lines.join("\n").replace(/^! {2}/, "")
}

/** The launcher, once home is ready. Alt-G calls `feature`, as a chooser would. */
async function open(context: AppContext, feature: (app: AppApi) => Promise<never>) {
  const sent: string[] = []
  const controller = createController(context, { hooks: { startClone: feature as never }, terminal: (sequence) => void sent.push(sequence) })
  const exit = controller.run()
  const app = createTestApp({ view: controller.view, keys: controller.keys, columns: 160, rows: 32 })
  const screen = () => frontOf(app).join("\n")
  const until = async (what: string, check: () => boolean) => {
    for (const deadline = Date.now() + 20_000; !check(); await sleep(5)) {
      if (Date.now() > deadline) throw new Error(`never: ${what}\n${screen()}`)
    }
  }
  const waitFor = async (text: string) => {
    await until(text, () => screen().includes(text))
    return screen()
  }
  await waitFor(`running  ${TARGET}`)
  return { exit, sent, screen, until, waitFor, press: app.press }
}

// ---- A chooser's Running → Switch -------------------------------------------------

test("a displayed checkout is verified between the lookup and the switch", async (t) => {
  const { context, calls } = scratch(t)
  let before: string[] = []
  const { exit, press } = await open(context, (app) =>
    app.hooks.switchToRunning(app, { sessionId: TARGET, verify: async () => void (before = calls()) }))
  press("alt+g")
  assert.equal(await exit, 0)
  assert.deepEqual(before, [LIST, LIST])
  assert.deepEqual(calls(), [LIST, LIST, SWITCH])
})

test("a checkout that changed is refused: nothing is sent, and dismissal returns to the opening block", async (t) => {
  const { context, calls } = scratch(t)
  const verify = async () => { throw new Refusal("Checkout no longer registered: /src/atlas") }
  const { exit, press, waitFor } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET, verify }))
  press("alt+g")
  const shown = await waitFor("Couldn't switch to the selected directory.")
  assert.equal(onlyDismissible(shown), "Couldn't switch to the selected directory.\nCheckout no longer registered: /src/atlas")
  press("escape")
  assert.equal(await exit, 1)
  assert.deepEqual(calls(), [LIST, LIST, FOCUS])
})

test("a session that ended is reported before its checkout is looked at", async (t) => {
  const { context, calls, list } = scratch(t)
  let verified = false
  const { exit, press, waitFor } = await open(context, (app) =>
    app.hooks.switchToRunning(app, { sessionId: TARGET, verify: async () => void (verified = true) }))
  list(HOST, "session:2") // the other one has the same label
  press("alt+g")
  const shown = await waitFor(`That session is no longer running (${TARGET}).`)
  assert.equal(onlyDismissible(shown), `That session is no longer running (${TARGET}).\nNothing was recreated or substituted.`)
  press("enter")
  assert.equal(await exit, 1)
  assert.equal(verified, false)
  assert.deepEqual(calls(), [LIST, LIST, FOCUS])
})

test("Esc during the verification stops it, and nothing is sent", async (t) => {
  const { context, calls } = scratch(t)
  let signal: AbortSignal | undefined
  const verify = (given: AbortSignal) => {
    signal = given
    return new Promise<void>((resolve) => given.addEventListener("abort", () => resolve()))
  }
  const { exit, press, until } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET, verify }))
  press("alt+g")
  await until("the verification", () => signal !== undefined)
  press("escape")
  assert.equal(await exit, 0)
  assert.equal(signal!.aborted, true)
  assert.deepEqual(calls(), [LIST, LIST, FOCUS])
})

// ---- A switch whose job fails ------------------------------------------------------

test("a job that can't start sends nothing, and dismissal still returns to the opening block", async (t) => {
  const { at, context, calls } = scratch(t)
  context.jobs.argv0 = [at("no-such-runtime")]
  const { exit, press, waitFor } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET }))
  press("alt+g")
  const shown = await waitFor(`Couldn't switch to session ${TARGET}.`)
  assert.ok(onlyDismissible(shown).startsWith(`Couldn't switch to session ${TARGET}.\nCouldn't run ${at("no-such-runtime")}.\n`), shown)
  press("escape")
  assert.equal(await exit, 1)
  assert.deepEqual(calls(), [LIST, LIST, FOCUS])
})

test("a job without a result leaves the outcome open: its diagnostic is shown, and focus isn't taken back", async (t) => {
  const { at, context, calls } = scratch(t)
  writeFileSync(at("crash.mjs"), `console.error("out of luck"); process.exit(3)`)
  context.jobs.argv0 = [process.execPath, at("crash.mjs")]
  const { exit, press, waitFor } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET }))
  press("alt+g")
  const shown = await waitFor(`Couldn't switch to session ${TARGET}.`)
  assert.equal(onlyDismissible(shown).replaceAll("\n", " "), `Couldn't switch to session ${TARGET}. ` +
    `The launch helper ended without a result (exit 3). out of luck ${SWITCH_GUIDANCE}`)
  press("escape")
  assert.equal(await exit, 1)
  assert.deepEqual(calls(), [LIST, LIST])
  assert.deepEqual(readdirSync(context.jobs.dir), [])
})

test("an acceptance in a directory that replaced the job's isn't believed: the switch is unconfirmed", async (t) => {
  const { at, context, calls } = scratch(t)
  writeFileSync(at("running"), "")
  context.jobs.argv0 = ["/bin/sh", "-c", usurped({ status: "accepted" }, at("running"))]
  const { exit, press, waitFor } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET }))
  press("alt+g")
  const shown = onlyDismissible(await waitFor(`Couldn't switch to session ${TARGET}.`)).replaceAll("\n", " ")
  const [name] = readdirSync(context.jobs.dir)
  assert.equal(shown, `Couldn't switch to session ${TARGET}. The job directory was removed or replaced: ${at("jobs", name!)} ` +
    `The request may or may not have been carried out. ${SWITCH_GUIDANCE}`)
  press("escape")
  assert.equal(await exit, 1)
  rmSync(at("running"))
  // Focus isn't taken back: the switch may have happened. The replacement keeps what's in it.
  assert.deepEqual(calls(), [LIST, LIST])
  assert.deepEqual(readdirSync(at("jobs", name!)), ["result.json"])
})

// ---- Files that a job leaves behind ---------------------------------------------------

test("a switch says what its job left behind, whether it was accepted or not", async (t) => {
  const { at, context, calls } = scratch(t)
  context.rex.bin = writeUntidyRex(at("untidy-rex"), context.jobs.dir, at("rex"))
  const told = async () => {
    const { ending } = await runFeature(context, (app) => switchToRunning(app, { sessionId: TARGET }))
    assert.ok(ending.end === "fail", JSON.stringify(ending))
    return ending.text.split("\n")
  }
  const [accepted, ...left] = await told()
  assert.equal(accepted, `Switch request accepted for ${TARGET}.`)
  assertLeft(context.jobs.dir, left, 1)
  assert.deepEqual(calls(), [LIST, SWITCH])

  writeFileSync(at("refusal"), "no such luck\n")
  const refused = await told()
  assert.deepEqual(refused.slice(0, -1), [`Couldn't switch to session ${TARGET}.`, "no such luck",
    "rex exit 1; the switch was not retried.", SWITCH_GUIDANCE])
  assertLeft(context.jobs.dir, refused.slice(-1), 1)
})

test("a switch whose history isn't saved says that and what its job left behind", async (t) => {
  const { context } = scratch(t)
  const result: SwitchResult = { status: "history-unsaved", error: "No room for it." }
  // The payload file is $2.
  context.jobs.argv0 = ["/bin/sh", "-c", `
cd "\${2%/*}" && : >theirs && echo '${JSON.stringify(result)}' >result.partial && /bin/mv result.partial result.json`]
  const { ending } = await runFeature(context, (app) => switchToRunning(app, { sessionId: TARGET }))
  assert.ok(ending.end === "fail", JSON.stringify(ending))
  const [first, second, ...left] = ending.text.split("\n")
  assert.deepEqual([first, second], [`Switch request accepted for ${TARGET}; history could not be saved.`, "No room for it."])
  assertLeft(context.jobs.dir, left, 1)
})

// ---- After an accepted switch --------------------------------------------------------

test("a state file damaged since home was shown is backed up, with one notification and a panel that waits", async (t) => {
  const { context, calls } = scratch(t)
  const { exit, press, sent, waitFor } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET }))
  writeFileSync(context.state.path, "{damaged")
  assert.deepEqual(sent, [])
  press("enter") // home's first row is the target
  const shown = await waitFor(`Switch request accepted for ${TARGET}.`)
  assert.match(shown, /Previous session state was damaged or incompatible\.\s+Backup: .*mru\.json\.damaged\./)
  assert.match(sent.join(""), /^\x1b\]9;[^\x07]*damaged[^\x07]*\x07$/)
  press("r")
  press("escape")
  assert.equal(await exit, 1)
  assert.deepEqual(calls(), [LIST, LIST, SWITCH])
  assert.deepEqual(JSON.parse(readFileSync(context.state.path, "utf8")).entries, [ATLAS])
})

test("a history that is moved during the save is said by a panel that waits, without a notification of damage", async (t) => {
  const { at, context, calls } = scratch(t)
  context.jobs.argv0 = [process.execPath, "--import", movedDuringSave(at("state"), at("moved")), MAIN]
  const { exit, press, sent, waitFor } = await open(context, (app) => app.hooks.switchToRunning(app, { sessionId: TARGET }))
  press("enter") // home's first row is the target
  const shown = await waitFor(`Switch request accepted for ${TARGET}.`)
  assert.match(onlyDismissible(shown).replaceAll("\n", " "), new RegExp(`^Switch request accepted for ${TARGET}\\. .*/state was moved or ` +
    "replaced during the save\\. This change is in the directory that was there before\\.$"))
  press("escape")
  assert.equal(await exit, 1)
  assert.deepEqual(sent, [])
  assert.deepEqual(calls(), [LIST, LIST, SWITCH])
  assert.deepEqual(JSON.parse(readFileSync(at("moved/mru.json"), "utf8")).entries, [ATLAS])
})

test("the Startup command gets a receipt for a switch to another session only", async (t) => {
  const { at, context } = scratch(t)
  const listener = await createReceiptListener(at())
  t.after(listener.close)
  context.startup = { notifySocket: listener.path }
  for (const [target, receipt] of [[HOST, null], [TARGET, { source: HOST, sender: "block:launcher", target: TARGET }]] as const) {
    const { exit, press } = await open(context, (app) => completeHandoff(app, target))
    press("alt+g")
    assert.equal(await exit, 0)
    assert.deepEqual(await listener.next(), receipt)
  }
})

test("a retained warning exits with 1, but with 0 once the Startup command has its receipt", async (t) => {
  const { at, context } = scratch(t)
  const listener = await createReceiptListener(at())
  t.after(listener.close)
  const cases: [startup: AppContext["startup"], target: string, code: number][] = [
    [undefined, TARGET, 1],
    [{}, TARGET, 1], // a Startup command that won't close its session
    [{ notifySocket: listener.path }, HOST, 1],
    [{ notifySocket: listener.path }, TARGET, 0],
  ]
  for (const [startup, target, code] of cases) {
    const { exit, press, waitFor } = await open({ ...context, startup }, (app) => completeHandoff(app, target, ["History is odd."]))
    press("alt+g")
    await waitFor("History is odd.")
    press("escape")
    assert.equal(await exit, code, JSON.stringify([startup, target]))
  }
  assert.equal((await listener.next())?.target, TARGET)
  assert.equal(await listener.next(), null)
})

test("a receipt that can't be sent is said, together with the retained warning, and exits with 1", async (t) => {
  const { at, context } = scratch(t)
  const listener = await createReceiptListener(at())
  t.after(listener.close)
  const { launcherBlock: _, ...unidentified } = context
  for (const broken of [{ ...context, startup: { notifySocket: at("nobody") } }, { ...unidentified, startup: { notifySocket: listener.path } }]) {
    const { exit, press, waitFor } = await open(broken, (app) => completeHandoff(app, TARGET, ["History is odd."]))
    press("alt+g")
    const shown = await waitFor("Switch accepted; could not notify the startup host.")
    assert.equal(onlyDismissible(shown), "Switch accepted; could not notify the startup host. It will stay open.\nHistory is odd.")
    press("escape")
    assert.equal(await exit, 1)
  }
  assert.equal(await listener.next(), null)
  assert.equal(existsSync(at("nobody")), false)
})

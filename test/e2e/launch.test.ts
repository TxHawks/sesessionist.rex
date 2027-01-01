// Launching as the Rex action's pane does it: the bundle in a PTY, detached jobs, the stand-in rex, a real state file.
// The handoff and the history's warnings are in launch-handoff.test.ts, the other refusals and the checkouts in
// test/unit/launch-flow.test.ts and its neighbours. Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { readUses } from "../../src/state/uses.ts"
import type { Origin } from "../../src/types.ts"
import { HOST_SESSION, RETURN_BLOCK, SESSIONS, until } from "../support/fixture.ts"
import { writeProgram } from "../support/stand-in.ts"
import {
  LIST, READY, CREATED, FOCUS, SWITCH, BLOCKED, atlas, other, launcher, text, flat, says, dismissed,
} from "../support/launch-pane.ts"

const FOCUS_BACK = ["focus", "-s", HOST_SESSION, RETURN_BLOCK]
const PENDING = "New session state unknown; Retry if needed."

// ---- A launch -------------------------------------------------------------------

test("a project launch creates the whole layout at once, records it, and hands off by the returned ID", async (t) => {
  const { fx, work, select, writeState, readState, requests, target } = launcher(t)
  const app = await select()
  // Another launcher saves its own launch meanwhile.
  const earlier = { root: "/prior", preset_id: "base", origin: other }
  writeState({ entries: [other, atlas], sessions: { [SESSIONS[1]!.session_id]: earlier } })
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  const block = { block: { flavor: "com.superlogical.terminal.shell", options: { cwd: work } } }
  assert.deepEqual(target().request, {
    label: "☀ Atlas",
    initial_windows: [
      { window_label: "Editor", layout: { split: { direction: "horizontal", ratio: 0.7, before: block,
        after: { split: { direction: "vertical", ratio: 0.5, before: { block: { ...block.block, label: "logs" } }, after: block } } } } },
      { window_label: "Tab 2", layout: block },
    ],
  })
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, SWITCH])
  assert.deepEqual(readState(), { version: 1, entries: [atlas, other],
    sessions: { [SESSIONS[1]!.session_id]: earlier, [CREATED]: { root: work, preset_id: "dev", origin: atlas } } })
  assert.equal(target().focus, "block:created-1-0-0")
  assert.equal(fx.selected(), CREATED)
})

test("Edit MRU replays an ad hoc launch from its saved inputs", async (t) => {
  const { fx, open, stateFile, writeState, readState, target } = launcher(t)
  const source = fx.path("home/one off")
  fs.mkdirSync(source)
  const origin: Origin = { kind: "adhoc", preset_id: "dev", source_dir: source, base_name: "Review" }
  writeState({ entries: [atlas, origin] })
  const app = open()
  await app.waitFor(READY)
  app.press("alt+m")
  await app.waitFor("Filter launches")
  app.write("Review")
  await app.waitFor("Ad-hoc launch")
  fs.renameSync(source, `${source}.away`)
  app.press("enter")
  const refusal = flat(await app.waitFor("↵ b back | r retry | esc dismiss"))
  assert.ok(refusal.includes(`Couldn't replay Review from ${source} with layout dev. Directory not found: ${source}`), refusal)
  fs.renameSync(`${source}.away`, source)
  app.press("r")
  assert.equal(await app.waitExit(), 0)
  assert.equal(target().label, "Review")
  assert.deepEqual(readState().entries, [origin, atlas])
  assert.deepEqual(readUses(stateFile).uses.map(({ presetId }) => presetId), [undefined, undefined], "no use of the layout")
})

// ---- Before the request -----------------------------------------------------------

test("a refusal before the request offers Back to the filtered home, or a Retry that checks everything again", async (t) => {
  const { fx, work, select, stateFile, creations, target } = launcher(t)
  const app = await select()
  fs.rmdirSync(work)
  app.press("enter")
  await app.waitFor("↵ b back | r retry | esc dismiss")
  assert.match(text(app), /Couldn't launch project atlas\.\n\nDirectory not found: /)
  app.press("b")
  await app.waitFor("☀ Atlas  atlas")
  assert.match(text(app), /⚡.? +atlas/)
  app.press("enter")
  await app.waitFor("Directory not found")
  fs.mkdirSync(work)
  fx.setSessions([SESSIONS[0]!, { session_id: "session:2", label: "☀ ATLAS" }])
  app.press("r")
  await app.waitFor('A session named "☀ Atlas" is already running; no session was created.')
  assert.deepEqual(creations(), [])
  assert.equal(fs.existsSync(stateFile), false)
  fx.setSessions([SESSIONS[0]!, { session_id: "session:2", label: "renamed" }])
  app.press("r")
  assert.equal(await app.waitExit(), 0)
  assert.equal(target().label, "☀ Atlas")
  assert.equal(fx.selected(), CREATED)
})

test("Esc during the checks sends nothing, and returns to the opening block", async (t) => {
  const { fx, select, requests, creations } = launcher(t)
  const app = await select()
  const listing = fx.hold("list")
  app.press("enter")
  await listing.reached()
  await app.waitFor("No session has been requested yet.")
  await dismissed(app, 0)
  assert.deepEqual(requests(), [LIST, FOCUS_BACK])
  await listing.release()
  assert.deepEqual(creations(), [])
})

test("two launchers competing for one name create one session, whatever temporary directory each has", async (t) => {
  const { fx, select, readState, requests, creations } = launcher(t)
  fs.mkdirSync(fx.path("tmp2"), { mode: 0o700 })
  const winner = await select()
  const loser = await select({ env: { ...fx.env, TMPDIR: fx.path("tmp2") } })
  const listing = fx.hold("list")
  winner.press("enter")
  await listing.reached()
  loser.press("enter")
  await loser.waitFor("No session has been requested yet.")
  await listing.release()
  assert.equal(await winner.waitExit(), 0)
  await loser.waitFor("is already running")
  await dismissed(loser)
  // The loser had to wait for the winner before it could even look at the names.
  assert.deepEqual(requests().slice(0, 4), [LIST, LIST, LIST, "create"])
  assert.deepEqual(creations(), [0])
  assert.deepEqual(readState().entries, [atlas])
})

// ---- A directory made on the folder screen --------------------------------------------------

test("a refused launch keeps the directory made for it, and Retry takes no other one at its path", async (t) => {
  const { fx, stateFile, createSource, creations } = launcher(t)
  const source = fx.path("home/new project")
  const app = await createSource(source)
  fx.setFlag("create-error", "Error: session limit reached (status=409 code=conflict)\n")
  app.press("enter")
  const refusal = flat(await app.waitFor("r retry | ↵ esc dismiss"))
  assert.ok(refusal.includes(`Directory created: ${source} Session creation rejected for "new project" at ${source}.`), refusal)
  fx.clearFlag("create-error")
  fs.rmdirSync(source)
  fs.mkdirSync(source)
  fs.writeFileSync(path.join(source, "theirs"), "untouched")
  app.press("r")
  const replaced = (await app.waitFor("Created directory was replaced")).filter(Boolean).join("\n")
  assert.equal(replaced, `!  Couldn't launch from ${source} with layout dev.\nDirectory created: ${source}\n` +
    `Created directory was replaced: ${source}\nNo session creation was requested this time.\n↵ esc dismiss`)
  app.write("rb")
  await dismissed(app)
  assert.deepEqual(creations(), [1])
  assert.deepEqual(fs.readdirSync(source), ["theirs"])
  assert.equal(fs.existsSync(stateFile), false)
})

test("a directory made for a launch is still named when the handoff is refused", async (t) => {
  const { fx, createSource, requests, stateFile, readState, target } = launcher(t)
  const source = fx.path("home/new project")
  const app = await createSource(source)
  fx.setFlag("deny-focus")
  app.press("enter")
  const refusal = flat(await app.waitFor("r retry | ↵ esc dismiss"))
  assert.ok(refusal.includes(`Session created (${CREATED} at ${source}); couldn't focus its first pane.`), refusal)
  assert.ok(refusal.includes(`Directory created: ${source}`), refusal)
  fx.clearFlag("deny-focus")
  app.press("r")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS, LIST, FOCUS, SWITCH])
  const [{ layout }] = target().request!.initial_windows as [{ layout: { split: { before: { block: { options: object } } } } }]
  assert.deepEqual([target().label, layout.split.before.block.options], ["new project", { cwd: source }])
  assert.deepEqual(readState().entries, [{ kind: "adhoc", preset_id: "dev", source_dir: source, base_name: "new project" }])
  assert.deepEqual(readUses(stateFile).uses.map(({ presetId }) => presetId), ["dev", undefined, undefined], "one use of the layout")
})

// ---- The pending or failed request --------------------------------------------------

test("a rejected creation can be retried, from the checks on", async (t) => {
  const { fx, work, select, stateFile, creations, readState } = launcher(t)
  fx.setFlag("create-error", "Error: session limit reached (status=409 code=conflict)\n")
  const app = await select()
  app.press("enter")
  // Not just for Dismiss: the pending request's hint has one, too.
  const rejection = flat(await app.waitFor(says("Session creation rejected")))
  assert.ok(rejection.includes(`Session creation rejected for "☀ Atlas" at ${work}. Error: session limit reached`), rejection)
  assert.ok(rejection.endsWith("(status=409 code=conflict) r retry | ↵ esc dismiss"), rejection)
  assert.equal(fs.existsSync(stateFile), false)
  fx.clearFlag("create-error")
  fs.rmdirSync(work)
  app.press("r")
  await app.waitFor("Directory not found")
  assert.deepEqual(creations(), [1])
  fs.mkdirSync(work)
  app.press("r")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(creations(), [1, 0])
  assert.deepEqual(readState().entries, [atlas])
})

test("an unknown outcome is never retried or adopted, and a fresh launcher checks the name as usual", async (t) => {
  const { fx, select, stateFile, creations } = launcher(t)
  for (const [reply, report] of [["Error: connection lost\n", "(rex exit 1). Error: connection lost"], [{ code: 0, stdout: "{}" }, "(rex exit 0)."]] as const) {
    fx.setFlag("create-unknown", reply)
    fx.setSessions(SESSIONS)
    const app = await select()
    app.press("enter")
    // The hint of a pending request says the same, except for the reply.
    const screen = flat(await app.waitFor(says(report)))
    assert.ok(screen.includes(`${PENDING} ${BLOCKED} Session ☀ Atlas at `), screen)
    assert.ok(!screen.includes("r retry") && !screen.includes("b back"), screen)
    app.write("rb")
    await dismissed(app)
  }
  assert.deepEqual(creations(), [1, 0])
  assert.equal(fx.selected(), undefined)
  assert.equal(fs.existsSync(stateFile), false)

  const fresh = await select()
  fresh.press("enter")
  await fresh.waitFor("is already running")
  await dismissed(fresh)
  assert.equal(creations().length, 2)
})

test("a creation dismissed while pending is recorded once Rex replies, without a handoff or holding up others", async (t) => {
  const { fx, work, definitions, select, stateFile, readState, requests } = launcher(t)
  // Only this launcher's rex holds the reply back.
  const slow = fx.path("slow")
  const late = fx.path("rex/late")
  fs.mkdirSync(slow)
  fs.writeFileSync(late, "")
  writeProgram(path.join(slow, "rex"), `reply=$('${fileURLToPath(new URL("../fixtures/bin/rex", import.meta.url))}' "$@") || exit
case "$*" in *session.create*) n=0; while [ -e '${late}' ] && [ $((n += 1)) -le 3000 ]; do /bin/sleep 0.02; done ;; esac
printf '%s\\n' "$reply"
`)
  const app = await select({ env: { ...fx.env, PATH: `${slow}:${fx.env.PATH}` } })
  app.press("enter")
  await app.waitFor(PENDING)
  assert.ok(says(BLOCKED)(app.screen()))
  app.write("rr")
  app.press("down")
  app.press("alt+m")
  assert.equal(fs.existsSync(stateFile), false)
  await dismissed(app, 0)
  assert.equal(fs.existsSync(stateFile), false, "it waited for the reply")
  assert.deepEqual(requests(), [LIST, LIST, "create", FOCUS_BACK])

  definitions.projects.atlas!.name = "Atlas II"
  const fresh = await select()
  fresh.press("enter")
  assert.equal(await fresh.waitExit(), 0)
  assert.deepEqual(Object.keys(readState().sessions), ["session:created-2"])

  fs.rmSync(late)
  const association = await until(() => readState().sessions[CREATED], "the late reply to be recorded")
  assert.deepEqual(association, { root: work, preset_id: "dev", origin: atlas })
  assert.deepEqual(readState().entries, [atlas])
  assert.equal(fx.selected(), "session:created-2")
  assert.deepEqual(requests().filter((args) => args[0] === "focus" && args[2] === CREATED), [])
  // Nobody is left to read the late job's result, so it removes its own files.
  const jobs = path.join(fx.path("tmp"), `rex-sesessionist-${process.getuid!()}`)
  await until(() => !fs.readdirSync(jobs).some((name) => name.startsWith("job-")), "the job's files to go")
})

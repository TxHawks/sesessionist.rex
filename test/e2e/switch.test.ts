// Switching from home: the bundle in a PTY, its detached job, the stand-in rex, a real state file. More of the flow:
// test/unit/switch-*.test.ts. Fixture evidence only: "accepted" is the stand-in's exit status, and no app switches.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { readUses } from "../../src/state/uses.ts"
import type { Origin, StateDoc } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, createFixture, until } from "../support/fixture.ts"
import type { Fixture } from "../support/fixture.ts"
import { HOST, SHELL_PROMPT, TARGET, startupFixture } from "../support/startup.ts"
import type { AppOptions } from "../support/terminal.ts"

const LIST = ["api", "call", "session.list"]
const FOCUS = ["focus", "-s", HOST_SESSION, RETURN_BLOCK]
const SWITCH = (id: string) => ["do", "session.select", `session_id=${id}`]
const [TWIN, KNOWN_TWIN, BETA] = ["session:0000bbbb", "session:0000cccc", "session:0000dddd"]

const ATLAS: Origin = { kind: "project", project_id: "atlas" }
const TOPIC: Origin = { kind: "adhoc", preset_id: "dev", source_dir: "/src/bare", base_name: "topic" }
const HISTORY: StateDoc = {
  version: 1,
  entries: [ATLAS, TOPIC],
  sessions: {
    [BETA]: { root: "/src/atlas", preset_id: "base", origin: ATLAS },
    [KNOWN_TWIN]: { root: "/src/topic-worktree", preset_id: "dev", origin: TOPIC },
  },
}
const PROMOTED: StateDoc = { ...HISTORY, entries: [TOPIC, ATLAS] }

/** A launcher over HISTORY, or over another state. */
function launcher(fx: Fixture, state: StateDoc = HISTORY) {
  const stateFile = fx.path("state/rex/sesessionist/mru.json")
  const jobs = fx.path("tmp", `rex-sesessionist-${process.getuid!()}`)
  fs.mkdirSync(path.dirname(stateFile), { recursive: true })
  fs.writeFileSync(stateFile, JSON.stringify(state))
  const publications = fx.recordPublications(stateFile)
  const args = ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
    "--definitions", JSON.stringify({ version: 1, presets: {}, projects: {} })]
  return {
    stateFile,
    /** Open it, and highlight the session that the query finds. */
    async choose(query: string, id: string, options: Partial<AppOptions> = {}) {
      const app = fx.spawnApp({ ...options, args: [...args, ...(options.args ?? [])] })
      await app.waitFor("● running")
      app.write(query)
      await app.waitFor(id)
      return app
    },
    bytes: () => fs.readFileSync(stateFile, "utf8"),
    read: () => JSON.parse(fs.readFileSync(stateFile, "utf8")) as StateDoc,
    /** The uses recorded so far, the last one first, without their times. */
    uses: () => readUses(stateFile).uses.map(({ time: _, ...use }) => use),
    /** Every state that the launcher and its jobs have saved, in order. */
    saved: () => publications().map((state) => JSON.parse(state) as StateDoc),
    /** The detached job has ended, and left no files. */
    jobEnded: () => until(() => fs.existsSync(jobs) && fs.readdirSync(jobs).length === 0, "the job to end"),
    requests: () => fx.calls().map((call) => call.args),
  }
}

const text = (screen: string[]) => screen.map((line) => line.trimEnd()).join("\n").trimEnd()
/** How a message without Back and Retry ends. */
const ONLY_DISMISS = "\n\n\n↵ esc dismiss"

test("identical labels switch by ID, and only the chosen session's own origin is promoted", async (t) => {
  const fx = createFixture(t)
  const { choose, bytes, read, saved, requests } = launcher(fx)
  const before = bytes()
  const sessions = fx.sessions()
  let app = await choose("dup", KNOWN_TWIN) // the history has it, so it was used before
  app.press("down")
  await app.waitFor(TWIN)
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.equal(fx.selected(), TWIN)
  assert.equal(bytes(), before, "a session of unknown origin took its twin's")

  app = await choose("dup", TWIN)
  app.press("down")
  await app.waitFor(KNOWN_TWIN)
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.equal(fx.selected(), KNOWN_TWIN)
  assert.deepEqual(read(), PROMOTED)
  assert.deepEqual(saved(), [PROMOTED], "saved for the session of unknown origin too, or more than once")
  assert.deepEqual(requests(), [LIST, LIST, SWITCH(TWIN), LIST, LIST, SWITCH(KNOWN_TWIN)], "focus was asked for")
  assert.deepEqual(fx.sessions(), sessions)
})

test("home lists the session that was switched to last first, whatever the sessions are called", async (t) => {
  const fx = createFixture(t)
  const { choose } = launcher(fx)
  for (const [query, id] of [["beta", BETA], ["/src/topic-worktree", KNOWN_TWIN]] as const) {
    const app = await choose(query, id)
    app.press("enter")
    assert.equal(await app.waitExit(), 0)
  }
  const app = await choose("", KNOWN_TWIN)
  for (const id of [BETA, TWIN]) {
    app.press("down")
    await app.waitFor(id)
  }
  app.press("esc")
  await app.waitExit()
})

test("a session that ended since is reported, and nothing takes its place", async (t) => {
  const fx = createFixture(t)
  const { choose, bytes, requests } = launcher(fx)
  const before = bytes()
  const app = await choose("beta", BETA)
  fx.setSessions([{ ...HOST, blocks: [RETURN_BLOCK] }, { session_id: "session:new", label: "beta" }])
  app.press("enter")
  const shown = text(await app.waitFor(`That session is no longer running (${BETA}).`))
  assert.ok(shown.endsWith(`That session is no longer running (${BETA}).\n\nNothing was recreated or substituted.${ONLY_DISMISS}`), shown)
  app.press("esc")
  assert.equal(await app.waitExit(), 1)
  assert.deepEqual(requests(), [LIST, LIST, FOCUS])
  assert.equal(bytes(), before)
})

test("a lookup that fails, or whose reply can't be trusted, is an error with the reason, even if it names the session", async (t) => {
  const untrusted = JSON.stringify({ sessions: [{ session_id: BETA, label: "beta" }, { session_id: "session:\x1b[2J" }] })
  for (const [flag, content, reason] of [
    ["list-error", { code: 6, stderr: "Error: session list unavailable\n" },
      "Couldn't list running sessions (rex exit 6).\n\nError: session list unavailable"],
    ["list-reply", untrusted, "Rex returned an unexpected session list."],
  ] as const) {
    const fx = createFixture(t)
    const { choose, requests } = launcher(fx)
    const app = await choose("beta", BETA)
    fx.setFlag(flag, content)
    app.press("enter")
    const shown = text(await app.waitFor(`Couldn't check session ${BETA}.`))
    assert.ok(shown.endsWith(`Couldn't check session ${BETA}.\n\n${reason}${ONLY_DISMISS}`), shown)
    app.press("esc")
    assert.equal(await app.waitExit(), 1)
    assert.deepEqual(requests(), [LIST, LIST, FOCUS])
  }
})

test("Esc during the lookup sends no switch, and returns to the opening block", async (t) => {
  const fx = createFixture(t)
  const { choose, bytes, requests } = launcher(fx)
  const before = bytes()
  const app = await choose("/src/topic-worktree", KNOWN_TWIN)
  const hold = fx.hold("list")
  app.press("enter")
  await app.waitFor(`Checking running session ${KNOWN_TWIN}.`)
  await hold.reached()
  app.press("esc")
  assert.equal(await app.waitExit(), 0)
  await hold.release()
  // The held lookup itself ends with the pane, and may never be answered.
  assert.deepEqual(requests().filter((args) => args[0] !== "api"), [FOCUS])
  assert.equal(bytes(), before)
})

test("a switch accepted after Esc, or after the pane closed, is recorded once and takes no focus", async (t) => {
  for (const leave of ["esc", "SIGHUP"]) {
    const fx = createFixture(t)
    const { choose, bytes, read, saved, uses, jobEnded, requests } = launcher(fx)
    const before = bytes()
    const app = await choose("/src/topic-worktree", KNOWN_TWIN)
    const earlier = uses()
    const hold = fx.hold("switch")
    app.press("enter")
    await app.waitFor(`Waiting for app switch to ${KNOWN_TWIN}.`)
    await hold.reached()
    if (leave === "esc") {
      app.press("esc")
      assert.equal(await app.waitExit(), 0)
    } else {
      await app.kill("SIGHUP")
    }
    assert.deepEqual([saved(), bytes(), uses()], [[], before, earlier], "recorded before Rex replied")
    await hold.release()
    await jobEnded()
    assert.deepEqual(saved(), [PROMOTED], "not saved exactly once")
    assert.deepEqual(read(), PROMOTED)
    assert.deepEqual(uses(), [{ sessionId: KNOWN_TWIN, launch: { origin: TOPIC, root: "/src/topic-worktree" } }, ...earlier])
    assert.deepEqual(requests(), [LIST, LIST, SWITCH(KNOWN_TWIN)])
  }
})

test("a late refusal, or a late acceptance for a session of unknown origin, leaves history alone; only the latter is a use", async (t) => {
  for (const [id, refused] of [[KNOWN_TWIN, true], [TWIN, false]] as const) {
    const fx = createFixture(t)
    const { choose, bytes, saved, uses, jobEnded, requests } = launcher(fx)
    const before = bytes()
    if (refused) fx.setFlag("switch-error", "Error: client timed out (status=504 code=timeout)\n")
    const app = await choose("dup", KNOWN_TWIN)
    if (id === TWIN) app.press("down")
    await app.waitFor(id)
    const earlier = uses()
    const hold = fx.hold("switch")
    app.press("enter")
    await hold.reached()
    app.press("esc")
    assert.equal(await app.waitExit(), 0)
    await hold.release()
    await jobEnded()
    assert.deepEqual([saved(), bytes()], [[], before])
    assert.deepEqual(uses(), refused ? earlier : [{ sessionId: id }, ...earlier])
    assert.deepEqual(requests(), [LIST, LIST, SWITCH(id)])
  }
})

test("a switch that isn't confirmed says why and what to check; it's never repeated or recorded", async (t) => {
  for (const flag of ["switch-error", "vanish-before-switch"]) {
    const fx = createFixture(t)
    const { choose, bytes, saved, requests } = launcher(fx)
    const before = bytes()
    const app = await choose("/src/topic-worktree", KNOWN_TWIN)
    fx.setFlag(flag)
    app.press("enter")
    const shown = text(await app.waitFor(`Couldn't switch to session ${KNOWN_TWIN}.`))
    const reason = flag === "switch-error" ? "Error: the app didn't answer" : "Error: no such session (status=404 code=session_not_found)"
    assert.ok(shown.includes(`Couldn't switch to session ${KNOWN_TWIN}.\n\n${reason}\nrex exit 1; the switch was not retried.\n`), shown)
    assert.match(shown.replace(/\s+/g, " "), /Check that Remote Control is on in Rex Settings → General\. Press Esc to close, then reopen the launcher/)
    assert.ok(shown.endsWith(ONLY_DISMISS), shown)
    app.write("rb")
    app.press("enter")
    assert.equal(await app.waitExit(), 1)
    assert.deepEqual(requests(), [LIST, LIST, SWITCH(KNOWN_TWIN)])
    assert.deepEqual([saved(), bytes()], [[], before])
  }
})

test("an accepted switch whose history can't be saved says so until it's dismissed, and repeats neither", async (t) => {
  const fx = createFixture(t)
  const { choose, stateFile, saved, requests } = launcher(fx)
  const app = await choose("beta", BETA)
  fs.rmSync(stateFile)
  fs.mkdirSync(stateFile)
  app.press("enter")
  const shown = text(await app.waitFor(`Switch request accepted for ${BETA}; history could not be saved.`))
  assert.match(shown, /Couldn't read or verify the existing session state, so it was left untouched\./)
  assert.ok(shown.endsWith(ONLY_DISMISS), shown)
  fs.rmdirSync(stateFile)
  app.press("r")
  app.press("esc")
  assert.equal(await app.waitExit(), 1)
  assert.equal(fx.selected(), BETA)
  assert.deepEqual(requests(), [LIST, LIST, SWITCH(BETA)])
  assert.deepEqual([saved(), fs.existsSync(stateFile)], [[], false])
})

test("opening and refreshing in a session of known origin is a use of the session, but doesn't change the history", async (t) => {
  const fx = createFixture(t)
  const here = { root: "/src/topic", preset_id: "dev", origin: TOPIC }
  const { choose, bytes, uses, requests } = launcher(fx, { ...HISTORY, sessions: { [HOST_SESSION]: here } })
  const before = bytes()
  const app = await choose("", BETA)
  fx.setSessions([{ ...HOST, blocks: [RETURN_BLOCK] }, { session_id: "session:new", label: "new" }])
  app.press("ctrl+r")
  await app.waitFor("session:new")
  app.press("esc")
  assert.equal(await app.waitExit(), 0)
  assert.equal(bytes(), before)
  const use = { sessionId: HOST_SESSION, launch: { origin: TOPIC, root: "/src/topic" } }
  assert.deepEqual(uses(), [use, use], "one for opening the launcher there, and one for when the session was created")
  assert.deepEqual(requests(), [LIST, LIST, FOCUS])
})

test("opened by the Startup command, a switch closes the empty session it started from, even with a warning to read", async (t) => {
  for (const damaged of [false, true]) {
    const host = startupFixture(t)
    const { fx } = host
    const starter = host.start()
    const { pane, socket } = await host.launcher(starter)
    fx.setSessions([HOST, TARGET])
    const { choose, stateFile } = launcher(fx)
    const app = await choose("beta", TARGET.session_id, {
      args: ["--startup", "--notify-socket", socket!], env: { ...fx.env, REX_BLOCK: pane },
    })
    if (damaged) fs.writeFileSync(stateFile, "{damaged")
    app.press("enter")
    if (damaged) {
      await app.waitFor("Previous session state was damaged or incompatible.")
      app.press("esc")
    }
    host.endLauncher(await app.waitExit())
    await until(() => fx.sessions().length === 1 || starter.screen().join("").includes(SHELL_PROMPT.trim()), "the host's end")
    assert.deepEqual(fx.sessions().map((session) => session.session_id), [TARGET.session_id])
    assert.equal(fx.selected(), TARGET.session_id)
  }
})

test("a Startup command that can't be told keeps its session, and the launcher says so", async (t) => {
  const fx = createFixture(t)
  const { choose, read } = launcher(fx)
  const app = await choose("/src/topic-worktree", KNOWN_TWIN, { args: ["--startup", "--notify-socket", fx.path("nobody")] })
  app.press("enter")
  await app.waitFor("Switch accepted; could not notify the startup host. It will stay open.")
  app.press("esc")
  assert.equal(await app.waitExit(), 1)
  assert.equal(fx.selected(), KNOWN_TWIN)
  assert.deepEqual(read(), PROMOTED)
})

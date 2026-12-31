// Home and Edit MRU as the Rex action opens them: the bundle in a PTY, the stand-in rex, a real state file.
// Covers A3 (the launcher's half), A13, A28-A30, A33, A35, A42, A48, A50, A56, A57, A59-A62 and A74. Fixture evidence
// only: no real Rex is involved.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { isDeepStrictEqual } from "node:util"
import type { Definitions, Origin, StateDoc } from "../../src/types.ts"
import { CLIENT, HOSTILE_LABEL, HOST_SESSION, RETURN_BLOCK, SESSIONS, createFixture } from "../support/fixture.ts"
import type { AppOptions } from "../support/terminal.ts"

const LIST = ["api", "call", "session.list"]
const FOCUS = ["focus", "-s", HOST_SESSION, RETURN_BLOCK]
const READY = "● running" // the first row's details: the sessions are there
const BETA = "session:0000dddd"

const project = (project_id: string): Origin => ({ kind: "project", project_id })

function launcher(t: Parameters<typeof createFixture>[0]) {
  const fx = createFixture(t)
  const work = fx.path("work")
  fs.mkdirSync(work)
  const definitions: Definitions = {
    version: 1,
    presets: { dev: { label: "Dev", base_dir: work, tabs: [{ layout: {} }] } },
    projects: { atlas: { preset: "dev", name: "The Atlas", root: work } },
  }
  const stateFile = fx.path("state/rex/sesessionist/mru.json")
  const args = () => ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
    "--definitions", JSON.stringify(definitions)]
  return {
    fx, work, definitions, stateFile, args,
    /** Open it with the definitions as they are now, like the Rex action after a config reload. */
    open: (options: Partial<AppOptions> = {}) => fx.spawnApp({ args: args(), ...options }),
    writeState(doc: Partial<StateDoc> | string) {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true })
      fs.writeFileSync(stateFile, typeof doc === "string" ? doc : JSON.stringify({ version: 1, entries: [], sessions: {}, ...doc }))
    },
    readState: () => JSON.parse(fs.readFileSync(stateFile, "utf8")) as StateDoc,
    requests: () => fx.calls().map((call) => call.args),
  }
}

// The emulator draws ⚡ one cell wide where tui and Rex count two, so the cell after it keeps its old content: "⚡.? +".
const text = (screen: string[]) => screen.map((line) => line.trimEnd()).join("\n")
/** For patterns over several lines: cleared cells are blanks that screen() keeps. */
const shows = (pattern: RegExp) => (screen: string[]) => pattern.test(text(screen))

/** Home's rows in a pane with a rail, without the highlight, the glyphs, the headings and the blank lines. */
const listed = (screen: string[]) => screen.flatMap((line) => /^.{30}[ ▎][^\s↵⚡] {2}(\S.*)$/u.exec(line.slice(0, 67).trimEnd())?.[1] ?? [])
/** Wait until exactly these rows are listed, in this order. */
const lists = (...rows: string[]) => (screen: string[]) => isDeepStrictEqual(listed(screen).map((row) => row.replace(/ {2,}/g, "  ")), rows)
/** What home's details say. */
const says = (screen: string[], label: string) => new RegExp(`${label} {2,}(\\S.*?)$`, "m").exec(text(screen))?.[1]

// ---- Home ---------------------------------------------------------------------

test("the launcher's own session is left out by ID, on open and on refresh", async (t) => {
  const { fx, open, requests } = launcher(t)
  // Another session has the same label.
  fx.setSessions([{ session_id: HOST_SESSION, label: "twin", blocks: [RETURN_BLOCK] }, { session_id: BETA, label: "twin" }])
  const app = open()
  const twins = (lines: string[]) => listed(lines).filter((name) => name === "twin").length
  assert.equal(twins(await app.waitFor(BETA)), 1)
  fx.setSessions([{ session_id: HOST_SESSION, label: "twin", blocks: [RETURN_BLOCK] }, { session_id: "session:9", label: "twin" }])
  app.press("ctrl+r")
  assert.equal(twins(await app.waitFor("session:9")), 1)
  assert.deepEqual(requests(), [LIST, LIST])
})

test("Esc and Ctrl-C close it without switching, and focus the block that opened it", async (t) => {
  // One of them in a terminal of 256 colours.
  for (const [key, COLORTERM] of [["esc", "truecolor"], ["ctrl+c", ""]] as const) {
    const { fx, open, requests } = launcher(t)
    const app = open({ env: { ...fx.env, COLORTERM } })
    await app.waitFor(READY)
    app.press(key)
    assert.equal(await app.waitExit(), 0)
    assert.deepEqual(requests(), [LIST, FOCUS])
    assert.equal(fx.sessions()[0]!.focus, RETURN_BLOCK)
    assert.equal(fx.selected(), undefined)
    assert.equal(app.terminal.buffer.active.type, "normal", "the terminal was not restored")
  }
})

test("an opening block that is gone doesn't keep it open", async (t) => {
  const { fx, open } = launcher(t)
  fx.setFlag("deny-focus")
  const app = open()
  await app.waitFor(READY)
  app.press("esc")
  assert.equal(await app.waitExit(), 0)
})

test("closing the pane ends it without a request", async (t) => {
  const { open, requests } = launcher(t)
  const app = open()
  await app.waitFor(READY)
  await app.kill("SIGHUP")
  assert.deepEqual(requests(), [LIST])
})

test("a refresh without matches keeps the query and finds a new session", async (t) => {
  const { fx, open, requests } = launcher(t)
  const app = open()
  await app.waitFor(READY)
  app.write("newcomer")
  await app.waitFor("No matches")
  fx.setSessions([...SESSIONS, { session_id: "session:new", label: "newcomer" }])
  app.press("ctrl+r")
  const screen = await app.waitFor("session:new")
  assert.match(screen[1]!, /⚡.? *newcomer +1 item *$/)
  assert.deepEqual(listed(screen), ["newcomer"])
  assert.deepEqual(requests(), [LIST, LIST])
})

test("a launcher keeps its opening definitions through refreshes, beside one that was opened with changed ones", async (t) => {
  const { fx, work, definitions, open } = launcher(t)
  const moved = fx.path("moved")
  fs.mkdirSync(moved)
  const first = open()
  await first.waitFor(READY)
  // The same IDs, so that a row or its details from the other catalog would show.
  definitions.presets.dev!.label = "Tools"
  definitions.projects = {
    atlas: { preset: "dev", name: "The New Atlas", root: moved },
    newcomer: { preset: "dev", name: "The Newcomer", root: work },
  }
  const second = open()
  await second.waitFor(READY)

  const hostile = `${HOSTILE_LABEL.slice(0, 30)}…`
  const sessions = ["beta", hostile, hostile]
  const old = ["atlas", "Dev  Create a new session"]
  const changed = ["atlas", "newcomer", "Tools  Create a new session"]
  await first.waitFor(lists(...sessions, ...old))
  await second.waitFor(lists(...sessions, ...changed))
  fx.setSessions([{ session_id: "session:new", label: "newcomer" }])
  for (const app of [first, second]) app.press("ctrl+r")
  await first.waitFor(lists("newcomer", ...old))
  await second.waitFor(lists("newcomer", ...changed))

  for (const [app, name, preset, root] of [[first, "The Atlas", "Dev", work], [second, "The New Atlas", "Tools", moved]] as const) {
    app.write("atlas")
    const screen = await app.waitFor(`${name}  atlas`)
    assert.deepEqual(["Session", "Folder", "Layout"].map((label) => says(screen, label)), [`${name}  atlas`, root, `${preset} (dev)  1 tab, 1 pane`])
  }
})

test("labels and paths are shown literally, and the filter finds a path by its end", async (t) => {
  const { fx, definitions, open } = launcher(t)
  const deep = fx.path("work", ..."abcdefgh".split("").map((name) => name.repeat(9)), "needle")
  fs.mkdirSync(deep, { recursive: true })
  definitions.projects.deep = { preset: "dev", name: "Deep", root: deep }
  const app = open({ cols: 64, rows: 32 })
  assert.ok(text(await app.waitFor(READY)).includes(HOSTILE_LABEL.slice(0, 40)))
  app.write("needle")
  const screen = await app.waitFor("Deep  deep")
  assert.match(text(screen), /▎. {2}deep$/mu)
  assert.ok(screen.join("").replace(/\s/g, "").includes(deep), "the details have the whole path")
})

test("a narrow pane keeps the details and wrapping navigation, and follows a resize", async (t) => {
  const { open } = launcher(t)
  const app = open({ cols: 40, rows: 24 })
  await app.waitFor(READY)
  app.press("up")
  await app.waitFor("Choose a folder for Dev")
  assert.match(text(app.screen()), /^ Folder .*^ Layout {4}Dev \(dev\)/ms, "the details are under the list")
  app.press("down")
  await app.waitFor("Switch to beta")
  app.resize(90, 30)
  await app.waitFor("tab next group    ⌃ R refresh    esc close")
  assert.match(app.screen()[1]!, /SE\/SESSION\/IST +⌥ Z folder {3}⌥ G GitHub {3}⌥ M history/)
  app.resize(120, 40)
  assert.match(text(await app.waitFor("Everything")), /History +⌥ M/)
})

test("keys sent before it was ready aren't lost", async (t) => {
  const { fx, open } = launcher(t)
  const hold = fx.hold("list")
  const app = open()
  await app.waitFor("⌃ R refresh")
  app.write("beta")
  await app.waitFor(/⚡.? *beta/)
  await hold.reached()
  await hold.release()
  await app.waitFor(BETA)
})

test("an unavailable project explains itself; Enter and B go back to home as it was left, dismissing exits with 1", async (t) => {
  const { work, open, requests } = launcher(t)
  fs.rmSync(work, { recursive: true })
  const app = open()
  await app.waitFor(READY)
  app.write("atlas")
  await app.waitFor("Explain The Atlas")
  const left = text(app.screen())
  assert.match(left, /⚡.? *atlas/)
  assert.match(left, /Directory not found:\s/)
  for (const key of ["enter", "b"]) {
    app.press("enter")
    await app.waitFor(shows(/Unavailable: atlas: Directory not found: .*\n+↵ b back \| esc dismiss/))
    app.press(key)
    await app.waitFor((screen) => text(screen) === left)
  }
  app.press("enter")
  await app.waitFor("Unavailable: atlas: Directory not found: ")
  app.press("esc")
  assert.equal(await app.waitExit(), 1)
  assert.deepEqual(requests(), [LIST, FOCUS])
})

test("a failed session list stays readable until it's dismissed", async (t) => {
  const { fx, open } = launcher(t)
  fx.setFlag("list-error")
  const app = open()
  await app.waitFor(shows(/Couldn't list running sessions \(rex exit 1\)\.\n\nError: session list unavailable\n+↵ esc dismiss/))
  app.press("enter")
  assert.equal(await app.waitExit(), 1)
})

test("an incomplete or unusable call stays readable until it's dismissed, and asks nothing of Rex", async (t) => {
  const { fx, args, requests } = launcher(t)
  const cases: [args: string[], env: Record<string, string>, says: string][] = [
    [args().slice(2), {}, "Open the launcher from the Rex app"],
    [[...args(), "--bogus"], {}, "Unknown launcher entry."],
    [args(), { REX_SERVER: "tcp://host:1" }, "REX_SERVER must name the local unix server (got: 'tcp://host:1')."],
    [args().with(-1, "{}"), {}, "Couldn't read the opening definitions."],
  ]
  for (const [given, env, says] of cases) {
    const app = fx.spawnApp({ args: given, env: { ...fx.env, ...env } })
    assert.match(text(await app.waitFor(says)), /\n↵ esc dismiss\s*$/)
    app.press("esc")
    assert.equal(await app.waitExit(), 1)
  }
  assert.deepEqual(requests(), [])
})

test("--server is enough where the pane has no REX_SERVER, for the launcher and its detached job", async (t) => {
  const { fx, args, requests } = launcher(t)
  const { REX_SERVER, ...env } = fx.env
  // The stand-in refuses a call unless --server and its inherited REX_SERVER are the same.
  for (const pane of [env, { ...env, REX_SERVER: "unix:///nowhere/rex.sock" }]) {
    const app = fx.spawnApp({ args: ["--server", REX_SERVER!, ...args()], env: pane })
    await app.waitFor(READY)
    app.write("beta")
    await app.waitFor(BETA)
    app.press("enter")
    assert.equal(await app.waitExit(), 0)
  }
  assert.equal(fx.selected(), BETA)
  const SWITCH = ["do", "session.select", `session_id=${BETA}`]
  assert.deepEqual(requests(), [LIST, LIST, SWITCH, LIST, LIST, SWITCH])
})

// ---- History --------------------------------------------------------------------

test("Edit MRU removes an entry, clears only when asked twice, and Esc returns to the filtered home", async (t) => {
  const { work, open, writeState, readState, requests } = launcher(t)
  const sessions = { [BETA]: { root: work, preset_id: "dev", origin: project("atlas") } }
  const oneOff: Origin = { kind: "adhoc", preset_id: "dev", source_dir: work, base_name: "One off" }
  writeState({ entries: [project("archived"), project("atlas"), oneOff], sessions })
  const app = open()
  await app.waitFor(READY)
  app.write("beta")
  await app.waitFor(BETA)
  app.press("alt+m")
  const all = text(await app.waitFor("Filter launches"))
  assert.match(all, /archived +✕[^]*atlas[^]*One off/)
  assert.match(all, /Hidden from home: /)

  app.press("ctrl+d")
  await app.waitFor(/Session {3}\S.* {2}atlas/)
  assert.deepEqual(readState(), { version: 1, entries: [project("atlas"), oneOff], sessions })

  for (const answer of [["enter"], ["down", "esc"]]) {
    app.press("ctrl+x")
    await app.waitFor(/Clear all launch history\?[^]*↵ Keep history/)
    for (const key of answer) app.press(key)
    await app.waitFor("Filter launches")
    assert.equal(readState().entries.length, 2)
  }
  app.press("ctrl+x")
  await app.waitFor("↵ Keep history")
  app.press("down")
  await app.waitFor("↵ Clear history")
  app.press("enter")
  await app.waitFor("No launch history")
  assert.deepEqual(readState(), { version: 1, entries: [], sessions })

  app.press("esc")
  assert.match(text(await app.waitFor(BETA)), /⚡.? *beta/)
  assert.deepEqual(requests(), [LIST])
})

test("a removal that can't be written says so, exits with 1, and the entry is still there", async (t) => {
  const { open, stateFile, writeState } = launcher(t)
  writeState({ entries: [project("archived")] })
  const directory = path.dirname(stateFile)
  const app = open()
  await app.waitFor(READY)
  app.press("alt+m")
  await app.waitFor("Session   archived")
  fs.chmodSync(directory, 0o500)
  try {
    app.press("ctrl+d")
    const shown = text(await app.waitFor("Launch history could not be saved."))
    assert.ok(shown.replace(/\n\s*/g, "").includes(directory), shown)
    app.press("esc")
    assert.equal(await app.waitExit(), 1)
  } finally {
    fs.chmodSync(directory, 0o700)
  }
  const again = open()
  await again.waitFor(READY)
  again.press("alt+m")
  await again.waitFor("Session   archived")
})

test("a damaged state warns until a refresh finds it repaired, and is never rewritten by reading", async (t) => {
  const { open, stateFile, writeState } = launcher(t)
  writeState("{damaged")
  const app = open()
  await app.waitFor(READY)
  const shown = text(app.screen())
  assert.match(shown, /Ignoring damaged or incompatible session state; origins are unknown\./)
  assert.match(shown, /mru\.json\.damaged\.\*/)
  assert.equal(fs.readFileSync(stateFile, "utf8"), "{damaged")
  assert.deepEqual(fs.readdirSync(path.dirname(stateFile)), ["mru.json"])
  writeState({ sessions: { [BETA]: { root: "/known/root", preset_id: "dev", origin: project("atlas") } } })
  app.press("ctrl+r")
  await app.waitFor("/known/root")
  assert.doesNotMatch(text(app.screen()), /Ignoring damaged/)
})

test("the highlighted project's checkouts are described once Git has answered", async (t) => {
  const { fx, definitions, open } = launcher(t)
  const git = fx.useGit()
  const container = fx.path("container")
  git("init", "-q", "--bare", path.join(container, ".bare"))
  fs.writeFileSync(path.join(container, ".git"), "gitdir: ./.bare\n")
  git("-C", container, "worktree", "add", "-q", "--orphan", "-b", "topic", "topic")
  definitions.projects.container = { preset: "dev", name: "Container", root: container }
  const app = open({ cols: 170 })
  await app.waitFor(READY)
  app.write("container")
  await app.waitFor("Git       chosen after Enter · 1 of 1 usable")
  await app.waitFor("Choose a worktree of Container")
})

// The controller with home and Edit MRU, on a test screen: a real state file and directories in a scratch tree, and a
// stand-in rex that answers session.list. The features (src/app/hooks) are replaced by recorders. Also what becomes of keys
// typed during waits, and what every feature gets from the controller: waits, messages, errors and the exit.
import assert from "node:assert/strict"
import fs, { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi, AppContext, Screen } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { Hooks } from "../../src/app/hooks/index.ts"
import { createFinder } from "../../src/folders/finder.ts"
import { readUses, recordArrivals } from "../../src/state/uses.ts"
import type { Launch } from "../../src/state/uses.ts"
import type { Definitions, Origin, StateDoc } from "../../src/types.ts"
import { createCloneForm } from "../../src/ui/clone-form.ts"
import { createConfirm } from "../../src/ui/confirm.ts"
import { createFolders } from "../../src/ui/folders.ts"
import { createList } from "../../src/ui/list.ts"
import { createMessage } from "../../src/ui/message.ts"
import { scratch as scratchHome } from "../support/folders.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import { CATEGORY, folderOf } from "../support/screen.ts"
import { writeProgram } from "../support/stand-in.ts"
import { sheetOf } from "../support/sheet.ts"

interface Cleanup { after(fn: () => void): void }

const HOST = "session:host"
const TABS = [{ layout: {} }]
const adhoc = (preset_id: string, source_dir: string, base_name: string): Origin => ({ kind: "adhoc", preset_id, source_dir, base_name })
const project = (project_id: string): Origin => ({ kind: "project", project_id })

/** A scratch tree with a stand-in rex, and a launcher over it that isn't opened yet. */
function scratch(t: Cleanup) {
  const name = `/tmp/sst-app-${process.pid}-${process.hrtime.bigint()}` // no random letters that a test's query could match
  mkdirSync(name, { mode: 0o700 })
  const root = realpathSync(name)
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const at = (...parts: string[]) => join(root, ...parts)
  mkdirSync(at("src"))
  writeFileSync(at("calls"), "")
  const setSessions = (...sessions: [id: string, label: string][]) =>
    writeFileSync(at("list.json"), JSON.stringify({ sessions: sessions.map(([session_id, label]) => ({ session_id, label })) }))
  setSessions([HOST, "alpha"], ["session:1", "beta"], ["session:2", "gamma"])
  // Fails while a file named "fail" exists; waits while one named "hold" does, for a minute or two at most.
  writeProgram(at("rex"), `shift 5
echo "$*" >>'${at("calls")}'
n=0; while [ -e '${at("hold")}' ] && [ $((n += 1)) -le 5000 ]; do sleep 0.01; done
[ -e '${at("fail")}' ] && { cat '${at("fail")}' >&2; exit 3; }
[ "$1" = focus ] || cat '${at("list.json")}'
`)

  const definitions: Definitions = {
    version: 1,
    presets: { dev: { label: "Dev", base_dir: at("src"), tabs: TABS } },
    projects: { atlas: { preset: "dev", name: "The Atlas", root: at("src") }, broken: { preset: "gone", name: "Broken", root: at("src") } },
  }
  const context: AppContext = {
    env: process.env, home: root, rex: { server: "unix:///x", client: "client:1", bin: at("rex") }, definitions,
    state: { path: at("state/mru.json") }, jobs: { dir: at("jobs"), argv0: [] },
    hostSession: HOST, returnBlock: "block:work",
  }
  mkdirSync(at("state"))
  return {
    root, at, context, setSessions,
    writeState: (doc: Partial<StateDoc>) =>
      writeFileSync(context.state.path, JSON.stringify({ version: 1, entries: [], sessions: {}, ...doc })),
    readState: () => JSON.parse(readFileSync(context.state.path, "utf8")) as StateDoc,
    calls: () => readFileSync(at("calls"), "utf8").split("\n").filter(Boolean),
  }
}

const LIST = "api call session.list"
const FOCUS = `focus -s ${HOST} block:work`

type Recorded = { [Name in keyof Hooks]?: (app: AppApi, request: never) => unknown }

/** Open the launcher. Its features do nothing but go back, unless `hooks` says otherwise. */
function launch(context: AppContext, hooks: Recorded = {}, size = { columns: 100, rows: 32 }) {
  const requests: [name: string, request: unknown][] = []
  const recorders = Object.fromEntries(
    ["switchToRunning", "launch", "startAdhoc", "chooseWorktree", "createWorktree", "startClone"].map((name) =>
      [name, async (app: AppApi, request: never) => {
        requests.push([name, structuredClone(request)])
        return (await hooks[name as keyof Hooks]?.(app, request)) ?? "back"
      }])) as unknown as Hooks
  const sent: string[] = []
  const controller = createController(context, { hooks: recorders, terminal: (sequence) => void sent.push(sequence) })
  let code: number | undefined
  const run = controller.run().then((result) => (code = result))
  let frames = 0
  const view: typeof controller.view = (frame) => {
    frames++
    controller.view(frame)
  }
  const app = createTestApp({ view, keys: controller.keys, mouse: true, ...size })
  const screen = () => app.screen().join("\n")
  /** What the wait, message or confirmation over the screen says, without its blank lines. */
  const sheet = () => sheetOf(app).filter(Boolean).join("\n")
  const until = async (check: () => boolean, what: string | RegExp) => {
    const deadline = Date.now() + 5000
    while (!check()) {
      if (Date.now() > deadline) throw new Error(`never: ${what}\n${screen()}`)
      await sleep(5)
    }
  }
  const waitFor = async (what: string | RegExp) => {
    await until(() => typeof what === "string" ? screen().includes(what) : what.test(screen()), what)
    return screen()
  }
  return { app, controller, requests, sent, run, code: () => code, frames: () => frames, screen, sheet, until, waitFor, press: (...keys: string[]) => keys.forEach(app.press) }
}

/**
 * Home's rows, without the highlight, the glyphs, the categories, the headings and the blank lines. In 100 columns,
 * the details begin in the 45th.
 */
const listed = (screen: string) => screen.split("\n")
  .flatMap((line) => /^ {2}[ ▌][^\s↵⚡] +(\S.*)$/u.exec(line.slice(0, 42).trimEnd())?.[1]!.replace(CATEGORY, "") ?? [])

/** Home's highlighted row, without the same. */
const picked = (screen: string) => /▌\S +(.*)$/mu.exec(screen)?.[1]!.replace(CATEGORY, "").split("  ")[0]

/** What home's details and its footer say. */
const says = (screen: string, label: "Session" | "Folder" | "Layout" | "Git" | "↵") => new RegExp(`${label} {2,}(\\S.*?)(?: {3,}|$)`, "m").exec(screen)?.[1]

/** What the bar says in Edit MRU: which list it is, and what to type. */
const HISTORY = /⚡ +History +Filter launches/
const NO_HISTORY = /⚡ +History +No launch history/

/** Let promise callbacks run, without giving a process time to answer. */
const settle = () => new Promise((resolve) => setImmediate(resolve))

// ---- Home ---------------------------------------------------------------------

test("home lists the other sessions, projects and presets, with the highlighted one's details", async (t) => {
  const { context, at } = scratch(t)
  const { waitFor, screen, press } = launch(context)
  await waitFor("beta")
  assert.match(screen(), /SE\/SESSION\/IST +⌥ Z folder {3}⌥ G GitHub {3}⌥ M history\n/)
  assert.match(screen(), /⚡ Pick a session, any session… +5 items\n/)
  assert.match(screen(), /↵ +Switch to beta +tab next group +⌃ R refresh +esc close/)
  assert.doesNotMatch(screen(), /alpha/, "the launcher's own session isn't offered")
  const details = () => (["Session", "Folder", "Layout", "Git"] as const).map((label) => says(screen(), label))
  assert.deepEqual(details(), ["beta  ● running  session:1", "—", "—", "—"])
  assert.deepEqual(listed(screen()).map((row) => row.replace(/ {2,}/g, "  ")), ["beta", "gamma", "atlas", "broken  ✕", "Dev  Create a new session"])

  // The home directory is ~, as the user would write it. What the tabs would look like comes from the definitions.
  press("down", "down")
  await waitFor(/Git +—/)
  assert.deepEqual(details(), ["The Atlas  atlas", "~/src", "Dev (dev)  1 tab, 1 pane", "—"])
  assert.match(screen(), /~\/src█/)
  assert.ok(!screen().includes(at("src")))
})

test("the running sessions are in the order of their last use, which breaks the ties of a filter and counts the launcher's own", async (t) => {
  const { context, at, setSessions } = scratch(t)
  setSessions([HOST, "alpha"], ["session:1", "beta one"], ["session:2", "beta two"], ["session:3", "beta three"])
  writeFileSync(at("state/uses"), `session:2\nsession:3\n${HOST}\n`)
  const { waitFor, until, screen, press, app } = launch(context)
  const running = () => listed(screen()).filter((row) => row.startsWith("beta"))
  await waitFor("beta one")
  assert.deepEqual(running(), ["beta two", "beta three", "beta one"])
  app.type("bet")
  assert.deepEqual(running(), ["beta two", "beta three", "beta one"])
  recordArrivals(context.state.path, 1000, HOST, { sessionId: "session:1" }) // another launcher's switch
  press("ctrl+r")
  await until(() => running()[0] === "beta one", "the other launcher's switch counts")
  assert.deepEqual(running(), ["beta one", "beta two", "beta three"])
  assert.deepEqual(readUses(context.state.path).order, ["session:1", HOST, "session:2", "session:3"])
})

/** A line of the record: a use some hours ago, with what it counts for if that's known. */
const useLine = (hours: number, sessionId: string, what?: Launch | { preset_id: string }) =>
  `${Math.floor(Date.now() / 1000) - hours * 3600}\t${sessionId}${what ? `\t${JSON.stringify(what)}` : ""}\n`

test("with a filter, the running sessions that are used most and most recently come first, after a whole name", async (t) => {
  const { context, at, setSessions, writeState } = scratch(t)
  const [main, fix, idle] = ["", "/fix", "/idle"].map((folder) => ({ origin: project("atlas"), root: `/code/atlas${folder}` }))
  const known = (launch: Launch | undefined) => ({ ...launch!, preset_id: "dev" })
  setSessions([HOST, "alpha"], ["session:bet", "bet"], ["session:never", "bet never"], ["session:once", "bet once"],
    ["session:old", "bet old"], ["session:new", "bet new"], ["session:idle", "bet idle"], ["session:outside", "alphabet outside"])
  writeState({ sessions: {
    "session:ended": known(main), "session:new": known(main), "session:once": known(fix), "session:idle": known(idle),
  } })
  writeFileSync(at("state/uses"), `${HOST}\nsession:old\nsession:once\n` + [
    useLine(1, "session:once", fix), useLine(2, "session:ended"), useLine(4, "session:ended", main), useLine(6, "session:ended"),
    useLine(8, "session:outside"), useLine(10, "session:outside"),
    ...[500, 510, 520, 530].map((hours) => useLine(hours, "session:old")), // three weeks ago, so they're worth half a use
  ].join(""))
  const { app, waitFor, until, screen, press } = launch(context)
  const running = () => listed(screen()).filter((row) => row.includes("bet"))
  await waitFor("bet once")
  const unfiltered = ["bet old", "bet once", "alphabet outside", "bet", "bet idle", "bet never", "bet new"]
  assert.deepEqual(running(), unfiltered)
  app.type("bet")
  const filtered = ["bet", "bet new", "alphabet outside", "bet once", "bet old", "bet idle", "bet never"]
  assert.deepEqual(running(), filtered)

  // What's recorded meanwhile counts once the list is loaded again.
  const uses = readFileSync(at("state/uses"), "utf8")
  writeFileSync(at("state/uses"), uses + [1, 3, 5, 7].map((hours) => useLine(hours, "session:idle", idle)).join(""))
  app.press("backspace")
  app.type("t")
  assert.deepEqual(running(), filtered)
  press("ctrl+r")
  await until(() => running()[1] === "bet idle", "the new uses count")
  assert.deepEqual(running(), ["bet", "bet idle", ...filtered.slice(1, 5), "bet never"])
  press("ctrl+u")
  assert.deepEqual(running(), unfiltered)
})

test("with a filter, projects and recent launches are ordered by all their uses, after the running sessions", async (t) => {
  const { context, at, setSessions, writeState } = scratch(t)
  for (const folder of ["api", "web", "notes", "drafts"]) mkdirSync(at(folder))
  context.definitions.projects = Object.fromEntries(["api", "web"].map((id) => [`rex-${id}`, { preset: "dev", name: id, root: at(id) }]))
  setSessions([HOST, "alpha"], ["session:once", "rex once"], ["session:often", "rex often"])
  const notes = adhoc("dev", at("notes"), "rex notes")
  const entries = [adhoc("dev", at("drafts"), "rex drafts"), project("rex-api"), project("rex-gone"), notes, project("rex-web")]
  const sessions = { "session:ended": { origin: project("rex-web"), root: at("web/fix"), preset_id: "dev" } }
  writeState({ entries, sessions })
  const used = (origin: Origin, root: string, ...hours: number[]) => hours.map((ago) => useLine(ago, "session:other", { origin, root }))
  writeFileSync(at("state/uses"), `${HOST}\nsession:once\nsession:often\n` + [
    ...used(notes, at("notes"), 2, 5), ...used(notes, at("notes/tree"), 2, 5, 8),
    ...[1, 3, 5, 7].map((hours) => useLine(hours, "session:often")),
    ...used(project("rex-gone"), at("gone"), 2, 4, 6),
    // In the same hour in two worktrees. The last-session key recorded one of them, which knows only the session.
    ...used(project("rex-web"), at("web"), 3), useLine(3, "session:ended"),
    useLine(1, "session:once"), ...used(project("rex-api"), at("api"), 21 * 24, 22 * 24),
  ].join(""))

  const { app, waitFor, until, screen, press } = launch(context)
  const rows = () => listed(screen()).filter((row) => row.startsWith("rex")).map((row) => row.replace(/ +✕$/, ""))
  await waitFor("rex once")
  const home = ["rex once", "rex often", "rex-api", "rex-web", "rex drafts", "rex notes"]
  assert.deepEqual(rows(), home)
  app.type("rex")
  const filtered = ["rex often", "rex once", "rex notes", "rex-web", "rex-api", "rex drafts"]
  assert.deepEqual(rows(), filtered)
  press("tab", "tab")
  assert.deepEqual(rows(), ["rex-web", "rex-api"])
  press("tab", "tab")
  assert.deepEqual(rows(), ["rex notes", "rex drafts"])
  press("tab", "ctrl+u")
  assert.deepEqual(rows(), home)

  press("alt+m")
  await waitFor(HISTORY)
  assert.deepEqual(rows(), ["rex drafts", "rex-api", "rex-gone", "rex notes", "rex-web"])
  app.type("rex")
  assert.deepEqual(rows(), ["rex notes", "rex-gone", "rex-web", "rex-api", "rex drafts"])

  // What's cleared ranks as before, and so does a launch that comes back to the history.
  press("ctrl+x")
  await waitFor("Clear all launch history?")
  press("down", "enter")
  await waitFor("No launch history")
  press("escape")
  await until(() => rows().length === 4, "home without the launches")
  app.type("rex")
  assert.deepEqual(rows(), ["rex often", "rex once", "rex-web", "rex-api"])
  writeState({ entries, sessions })
  press("ctrl+r")
  await until(() => rows().length === 6, "home with the launches again")
  assert.deepEqual(rows(), filtered)
})

test("with a filter, a layout's place among what isn't running depends on how much and how lately it was chosen", async (t) => {
  const { context, at, setSessions } = scratch(t)
  setSessions([HOST, "alpha"], ["session:never", "bet never"])
  context.definitions.projects = { "bet-web": { preset: "calm", name: "Web", root: at("src") } }
  context.definitions.presets = Object.fromEntries(["busy", "calm", "idle"].map((id) => [id, { label: `Bet ${id}`, tabs: TABS }]))
  const launched = (preset_id: string) => ({ origin: adhoc(preset_id, "/code/notes", "notes"), root: "/code/notes" })
  writeFileSync(at("state/uses"), `${HOST}\n` + [
    useLine(1, "session:ended", { preset_id: "calm" }), useLine(2, "session:c", { origin: project("bet-web"), root: at("src") }), useLine(20, "session:b", { preset_id: "busy" }),
    useLine(20, "session:b", launched("busy")), useLine(30, "session:a", { preset_id: "busy" }),
    useLine(40, "session:a", launched("idle")), useLine(50, "session:a", launched("idle")), // replays, or from before the upgrade
  ].join(""))
  const { app, waitFor, screen } = launch(context)
  const rows = () => listed(screen()).map((row) => row.replace(/ {2,}.*/, "")).filter((row) => /^bet/i.test(row))
  await waitFor("Bet busy")
  assert.deepEqual(rows(), ["bet never", "bet-web", "Bet busy", "Bet calm", "Bet idle"])
  app.type("bet")
  assert.deepEqual(rows(), ["bet never", "Bet busy", "Bet calm", "bet-web", "Bet idle"])
})

test("flipping between two sessions changes their order each time, but only without a filter", async (t) => {
  const { context, at, setSessions } = scratch(t)
  setSessions([HOST, "alpha"], ["session:1", "beta one"], ["session:2", "beta two"], ["session:3", "beta three"])
  writeFileSync(at("state/uses"), `${HOST}\n${useLine(1, "session:3")}${useLine(3, "session:3")}`)
  const { app, waitFor, until, screen, press } = launch(context)
  const running = () => listed(screen()).filter((row) => row.startsWith("beta"))
  await waitFor("beta one")
  const now = Date.now() / 1000
  for (const [nth, [target, first, second]] of [["session:1", "beta one", "beta three"], ["session:2", "beta two", "beta one"],
    ["session:1", "beta one", "beta two"], ["session:2", "beta two", "beta one"]].entries()) {
    recordArrivals(context.state.path, now - 50 + nth, readUses(context.state.path).order[0]!, { sessionId: target! })
    press("ctrl+u", "ctrl+r")
    await until(() => running()[0] === first && running()[1] === second, `${first} after flip ${nth + 1}`)
    app.type("beta")
    assert.equal(running()[0], "beta three", "it was used in two hours, the others only in one")
  }
})

test("the first launcher after an upgrade keeps the order of the running sessions, and counts the earlier ones", async (t) => {
  const { context, at, writeState, setSessions } = scratch(t)
  setSessions([HOST, "alpha"], ["session:1", "beta"], ["session:2", "gamma"], ["session:3", "delta"])
  const launched = { origin: project("atlas"), root: at("src") }
  writeState({ sessions: { "session:ended": { ...launched, preset_id: "dev" }, [HOST]: { ...launched, preset_id: "dev" } } })
  const history = readFileSync(context.state.path, "utf8")
  writeFileSync(at("state/recent-sessions"), `session:2\n${HOST}\nsession:1\n`)
  const { waitFor, screen } = launch(context)
  await waitFor("beta")
  assert.deepEqual(listed(screen()).slice(0, 3), ["gamma", "beta", "delta"])
  const { order, uses } = readUses(context.state.path)
  assert.deepEqual(order, [HOST, "session:2", "session:1"])
  assert.deepEqual(uses.map(({ time: _, ...use }) => use), [
    { sessionId: HOST, launch: launched }, // opening the launcher there
    { sessionId: HOST, launch: launched }, { sessionId: "session:ended", launch: launched },
  ])
  assert.deepEqual(readdirSync(at("state")).sort(), ["mru.json", "uses"])
  assert.equal(readFileSync(context.state.path, "utf8"), history)
})

test("opening the launcher is a use only where the user wasn't recorded last", async (t) => {
  const { context, at } = scratch(t)
  const open = async (hostSession: string) => {
    const { waitFor, press, run } = launch({ ...context, hostSession })
    await waitFor("gamma")
    press("escape")
    await run
  }
  const start = Math.floor(Date.now() / 1000)
  await open(HOST)
  const once = readFileSync(at("state/uses"), "utf8")
  await open(HOST)
  assert.equal(readFileSync(at("state/uses"), "utf8"), once)
  await open("session:1")
  const { order, uses } = readUses(context.state.path)
  assert.deepEqual(order, ["session:1", HOST])
  assert.deepEqual(uses.map(({ sessionId }) => sessionId), ["session:1", HOST])
  assert.ok(uses.every(({ time }) => time >= start && time <= Date.now() / 1000), JSON.stringify(uses))
})

test("without a record of uses that can be read, the running sessions are listed by name, and nothing is said", async (t) => {
  const { context, at, setSessions } = scratch(t)
  setSessions([HOST, "alpha"], ["session:1", "gamma"], ["session:2", "beta"])
  mkdirSync(at("state/uses"))
  const { waitFor, screen, sheet, sent } = launch(context)
  await waitFor("beta")
  assert.deepEqual(listed(screen()).slice(0, 2), ["beta", "gamma"])
  assert.match(screen(), /⚡ Pick a session, any session… +5 items\n/)
  assert.deepEqual([sheet(), sent], ["", []])
})

test("a layout's base directory is shown as it's defined, also if that's a link to another place", async (t) => {
  const { context, at } = scratch(t)
  mkdirSync(at("disk/work/api"), { recursive: true })
  symlinkSync(at("disk/work"), at("code"))
  context.definitions.presets.dev!.base_dir = at("code")
  context.definitions.projects.api = { preset: "dev", name: "API", root: "api" }
  const { app, waitFor, screen } = launch(context)
  await waitFor("beta")
  app.type("api")
  await waitFor("Start API")
  assert.equal(says(screen(), "Folder"), "~/code/api")
  app.press("ctrl+u")
  app.type("disk/")
  assert.ok(screen().replace(/\s/g, "").includes(at("disk/work/api")), "the filter found the whole path, so that's shown")
})

test("a path is only written another way if that leads there, and never with controls", async (t) => {
  const { context, at } = scratch(t)
  mkdirSync(at("valid/api"), { recursive: true })
  mkdirSync(at("clean/web"), { recursive: true })
  symlinkSync(at("clean"), at("bad\x1blink"))
  Object.assign(context.definitions.presets, {
    a: { base_dir: `${at("missing")}/../valid`, tabs: TABS },
    b: { base_dir: at("bad\x1blink"), tabs: TABS },
    c: { base_dir: at("bad\x1blink"), label: "Same", tabs: TABS },
  })
  context.definitions.projects.api = { preset: "dev", name: "API", root: at("valid/api") }
  context.definitions.projects.web = { preset: "dev", name: "Web", root: at("clean/web") }
  const { app, waitFor, screen } = launch(context)
  await waitFor("beta")
  app.type("api")
  assert.equal(says(screen(), "Folder"), "~/valid/api")
  app.press("ctrl+u")
  app.type("web")
  assert.equal(says(screen(), "Folder"), "~/bad\ufffdlink/web")
})

test("home writes a folder as the folder screen does, however the layouts' base directories are defined", async (t) => {
  const { context, at } = scratch(t)
  mkdirSync(at("code/api"), { recursive: true })
  symlinkSync(at("code"), at("short"))
  const tabs = [{ layout: {} }]
  Object.assign(context.definitions.presets, { slash: { base_dir: `${at("code")}/`, tabs }, link: { base_dir: at("short"), tabs } })
  context.definitions.projects.api = { preset: "dev", name: "API", root: at("code/api") }
  const { app, waitFor, screen } = launch(context)
  await waitFor("beta")
  app.type("api")
  assert.equal(says(screen(), "Folder"), "~/code/api")
  assert.equal(says(screen(), "Folder"), createFinder(context).show(at("code/api")))
})

test("the filter finds a path by its end, and the details show it whole, also if it's longer than their lines", async (t) => {
  const { context, at } = scratch(t)
  const deep = `${"long-directory-name/".repeat(4)}needle`
  mkdirSync(at(deep), { recursive: true })
  context.definitions.projects.deep = { preset: "dev", name: "Deep", root: at(deep) }
  const { app, waitFor, screen } = launch(context, {}, { columns: 60, rows: 30 })
  await waitFor("beta")
  assert.doesNotMatch(screen(), /needle/)
  app.type("needle")
  assert.equal(picked(screen()), "deep")
  assert.ok(screen().replace(/\s/g, "").includes(`~/${deep}`), screen())
  app.press("ctrl+u")
  app.type("The Atlas")
  assert.match(screen(), /No matches$/m, "the project's display name isn't searched")
})

test("Enter hands each kind of row to its feature, with literal values", async (t) => {
  const { context, at, writeState } = scratch(t)
  const odd = at("tab\there")
  mkdirSync(odd)
  writeState({ entries: [adhoc("dev", odd, "One off")] })
  const { app, requests, screen, waitFor, press } = launch(context)
  await waitFor("beta")
  const pick = async (query: string) => {
    press("ctrl+u")
    app.type(query)
    press("enter")
    await settle()
  }
  await pick("gam")
  await pick("atlas")
  await pick("One off")
  press("alt+g")
  await settle()
  assert.deepEqual(requests, [
    ["switchToRunning", { sessionId: "session:2" }],
    ["launch", { kind: "project", projectId: "atlas", heading: "Couldn't launch project atlas." }],
    // The heading is for display, so the path's tab is spelled out there, and only there.
    ["launch", { kind: "adhoc", presetId: "dev", sourceDir: odd, baseName: "One off", layoutChosen: false,
      heading: `Couldn't replay One off from '${at("tab")}\\there' with layout dev.` }],
    ["startClone", undefined],
  ])
  assert.match(screen(), /⚡ One off +1 item\n/, "Back lost the filter")
  assert.deepEqual(listed(screen()), ["One off"])
  assert.equal(says(screen(), "Folder"), "~/tab\ufffdhere")
})

test("an unavailable row explains itself, with Back to the filtered home", async (t) => {
  const { context } = scratch(t)
  const { app, requests, screen, sheet, waitFor, press, run } = launch(context)
  await waitFor("Dev")
  app.type("broken")
  await waitFor("Missing layout: gone")
  assert.equal(says(screen(), "↵"), "Explain Broken")
  press("enter")
  await waitFor("Unavailable: broken")
  assert.equal(sheet(), "✕  Unavailable: broken: Missing layout: gone\n↵ b back | esc dismiss")
  press("b")
  await settle()
  assert.equal(sheet(), "")
  assert.match(screen(), /⚡ broken/)
  press("enter")
  await waitFor("Unavailable: broken: Missing layout: gone")
  press("escape")
  assert.equal(await run, 1)
  assert.deepEqual(requests, [])
})

test("the draft's slot lasts until something else is chosen", async (t) => {
  const { context } = scratch(t)
  const slots: { draft?: unknown }[] = []
  const { app, requests, until, waitFor, press } = launch(context, {
    startAdhoc(_app, request: never) {
      const { slot } = request as { slot: { draft?: unknown } }
      slots.push(slot)
      slot.draft ??= `draft ${slots.length}`
    },
  })
  await waitFor("Dev")
  const choose = async (...keys: string[]) => {
    press(...keys)
    await settle()
  }
  app.type("Dev")
  await choose("enter")
  await choose("ctrl+r")
  await waitFor("Dev")
  await choose("enter")
  await waitFor("⚡ Dev")
  await until(() => requests.length > 1, "the second draft")
  assert.equal(slots[1], slots[0], "the same preset resumes its draft")
  await choose("alt+z")
  await choose("alt+z")
  await choose("enter")
  assert.deepEqual(slots.map((slot) => slot.draft), ["draft 1", "draft 1", "draft 3", "draft 3", "draft 5"])
  assert.deepEqual(requests.map(([, request]) => (request as { route: string }).route),
    ["preset", "preset", "directory-first", "directory-first", "preset"])
})

test("Esc and Ctrl-C dismiss home and focus the opening block; without one, nothing is focused", async (t) => {
  for (const key of ["escape", "ctrl+c"]) {
    const { context, calls } = scratch(t)
    const { waitFor, press, run } = launch(context)
    await waitFor("beta")
    press(key)
    assert.equal(await run, 0)
    assert.deepEqual(calls(), [LIST, FOCUS])
  }
  const { context, calls } = scratch(t)
  delete context.returnBlock
  const { waitFor, press, run } = launch(context)
  await waitFor("beta")
  press("escape")
  assert.equal(await run, 0)
  assert.deepEqual(calls(), [LIST])
})

test("Ctrl-R lists again, keeps the query, and still doesn't offer the host", async (t) => {
  const { context, setSessions, calls } = scratch(t)
  const { app, waitFor, press, screen } = launch(context)
  await waitFor("beta")
  app.type("new")
  await waitFor("No matches")
  setSessions([HOST, "new alpha"], ["session:9", "new runner"])
  press("ctrl+r")
  await waitFor("running  session:9")
  assert.match(screen(), /⚡ new/)
  assert.doesNotMatch(screen(), /new alpha/)
  assert.deepEqual(calls(), [LIST, LIST])
})

test("the list appears before Rex answers, and a fast Enter waits for its rows", async (t) => {
  const { context, at } = scratch(t)
  writeFileSync(at("hold"), "")
  const { app, requests, until, waitFor, screen, press } = launch(context)
  assert.match(screen(), /⌃ R refresh/)
  assert.doesNotMatch(screen(), /Nothing to show/)
  app.type("gam")
  press("enter")
  await waitFor("Loading…")
  assert.deepEqual(requests, [])
  rmSync(at("hold"))
  await until(() => requests.length > 0, "a request")
  assert.deepEqual(requests, [["switchToRunning", { sessionId: "session:2" }]])
})

test("Esc doesn't wait for Rex", async (t) => {
  const { context, at } = scratch(t)
  delete context.returnBlock
  writeFileSync(at("hold"), "")
  const { press, run } = launch(context)
  press("escape")
  assert.equal(await run, 0)
  rmSync(at("hold"))
})

test("no key is left to tui, which would stop the process on Ctrl-Z and exit with 130 on Ctrl-C", async (t) => {
  const { context } = scratch(t)
  const { controller, waitFor, run } = launch(context)
  await waitFor("beta")
  const claimed: boolean[] = []
  const app = createTestApp({ view: controller.view, keys: (key) => (claimed.push(controller.keys(key)), true) })
  for (const key of ["ctrl+z", "f5", "ctrl+c", "x"]) app.press(key)
  assert.deepEqual(claimed, [true, true, true, true])
  assert.equal(await run, 0)
})

test("a failed or unexpected session list ends the launcher once it's dismissed", async (t) => {
  const failing = scratch(t)
  writeFileSync(failing.at("fail"), "server \x1b[31mgone\x1b[0m")
  const first = launch(failing.context)
  await first.waitFor("Couldn't prepare Home.")
  assert.equal(first.sheet(), "!  Couldn't prepare Home.\nCouldn't list running sessions (rex exit 3).\nserver gone\n↵ esc dismiss")
  first.press("enter")
  assert.equal(await first.run, 1)

  const { context, at } = scratch(t)
  const second = launch(context)
  await second.waitFor("beta")
  writeFileSync(at("list.json"), '{"sessions":1}')
  second.press("ctrl+r")
  await second.waitFor("Rex returned an unexpected session list.")
  second.press("ctrl+c")
  assert.equal(await second.run, 1)
})

test("a startup launcher says what a switch does to its host, also in the pane that an ordinary terminal has room for", async (t) => {
  const { context } = scratch(t)
  const home = async (startup: NonNullable<AppContext["startup"]>, size?: { columns: number; rows: number }) => {
    const { app, waitFor, screen } = launch({ ...context, startup }, {}, size)
    await waitFor("beta")
    const first = screen()
    app.press("down")
    assert.equal(picked(screen()), "gamma")
    return [first, screen()] as const
  }
  for (const size of [undefined, { columns: 80, rows: 24 }, { columns: 64, rows: 19 }]) { // the default bounds are 80 % of a window
    const [stays, closes] = [await home({}, size), await home({ notifySocket: "/tmp/s" }, size)]
    ;["beta", "gamma"].forEach((name, nth) => {
      assert.match(stays[nth]!, new RegExp(`\\n {3}Startup host stays open\\.\\n {3}↵ +Switch to ${name}`))
      assert.match(closes[nth]!, new RegExp(`\\n {3}Switch closes this host if still empty\\. Esc keeps it\\.\\n {3}↵ +Switch to ${name}`))
    })
  }
})

// ---- The state file -------------------------------------------------------------

test("a damaged state warns on both screens and notifies once until it's repaired", async (t) => {
  const { context, writeState } = scratch(t)
  writeFileSync(context.state.path, "{")
  const { sent, waitFor, press, screen } = launch(context)
  await waitFor("beta")
  assert.match(screen(), /Ignoring damaged or incompatible session state; origins are unknown\.\n.*mru\.json\n.*mru\.json\.damaged\.\*/)
  press("alt+m")
  await waitFor(NO_HISTORY)
  assert.match(screen(), /Ignoring damaged/)
  press("ctrl+r")
  await waitFor(/^ {3}No launch history$/m) // the body's, which waits for the refresh; the field says it, too
  const notification = "\x1b]9;SE/SESSION/IST: Ignoring damaged or incompatible session state; origins are unknown.\x07"
  assert.deepEqual(sent, [notification])

  writeState({ entries: [project("atlas")] })
  press("ctrl+r")
  await waitFor("The Atlas")
  assert.doesNotMatch(screen(), /Ignoring damaged/)
  writeFileSync(context.state.path, "{")
  press("ctrl+r")
  await waitFor("Ignoring damaged")
  assert.deepEqual(sent, [notification, notification])
  assert.equal(readFileSync(context.state.path, "utf8"), "{", "reading never repairs the file")
})

test("an unreadable state warns without a notification", async (t) => {
  const { context } = scratch(t)
  mkdirSync(context.state.path)
  const { sent, waitFor, screen } = launch(context)
  await waitFor("Couldn't read or verify session state; origins are unknown.")
  assert.match(screen(), /mru\.json/)
  assert.deepEqual(sent, [])
})

// ---- Edit MRU -------------------------------------------------------------------

function withHistory(t: Cleanup) {
  const tree = scratch(t)
  tree.writeState({
    entries: [adhoc("gone", tree.at("src"), "twins"), project("atlas"), adhoc("dev", tree.at("src"), "twins"), project("archived")],
    sessions: { "session:1": { root: tree.at("elsewhere"), preset_id: "dev", origin: project("atlas") } },
  })
  return tree
}

test("Edit MRU shows every entry by recency and why home hides it, and Esc returns to home as it was", async (t) => {
  const { context, calls } = withHistory(t)
  const { app, waitFor, press, screen } = launch(context)
  await waitFor("beta")
  app.type("gam")
  press("alt+m")
  await waitFor(HISTORY)
  assert.match(screen(), /↵ +Explain twins +⌃ D remove +⌃ X clear all +⌃ R refresh +esc back/)
  assert.match(listed(screen()).join("\n"), /^twins +✕\natlas\ntwins\narchived +✕$/)
  assert.equal(says(screen(), "Layout"), "gone")
  assert.match(screen().replace(/\s+/g, " "), /Hidden from home: source matches a project root/)
  press("down")
  assert.deepEqual([says(screen(), "Session"), says(screen(), "Folder")], ["The Atlas  atlas", "~/src"])
  assert.match(screen().replace(/\s+/g, " "), /Hidden from home: project history is not repeated/)
  app.type("arch")
  press("escape")
  await waitFor("⚡ gam")
  assert.equal(picked(screen()), "gamma")
  press("alt+m")
  await waitFor(HISTORY)
  assert.equal(says(screen(), "↵"), "Explain twins", "it always opens unfiltered, at the top")
  assert.deepEqual(calls(), [LIST], "neither way refreshes")
})

test("Enter replays an entry and Back returns to Edit MRU; an unavailable one explains itself", async (t) => {
  const { context, at } = withHistory(t)
  const { requests, waitFor, press, screen, sheet } = launch(context)
  await waitFor("beta")
  press("alt+m", "down", "enter")
  await settle()
  press("down", "enter")
  await settle()
  assert.deepEqual(requests, [
    ["launch", { kind: "project", projectId: "atlas", heading: "Couldn't launch project atlas." }],
    ["launch", { kind: "adhoc", presetId: "dev", sourceDir: at("src"), baseName: "twins", layoutChosen: false,
      heading: `Couldn't replay twins from ${at("src")} with layout dev.` }],
  ])
  press("down", "enter")
  await waitFor("Unavailable: archived: Project no longer defined")
  press("b")
  await settle()
  assert.equal(sheet(), "")
  assert.match(screen(), HISTORY)
})

test("Ctrl-D removes exactly the highlighted entry from the latest file, without listing sessions again", async (t) => {
  const { context, at, writeState, readState, calls } = withHistory(t)
  const { app, waitFor, press, screen } = launch(context)
  await waitFor("beta")
  press("alt+m")
  app.type("twins")
  press("home") // where Ctrl-D would delete a character
  // Another launcher adds an entry and an association meanwhile.
  const { entries, sessions } = readState()
  const added = { "session:5": { root: at("src"), preset_id: "dev", origin: project("new") } }
  writeState({ entries: [project("new"), ...entries], sessions: { ...sessions, ...added } })
  press("ctrl+d")
  await waitFor(/↵ +Start twins in ~\/src with Dev/)
  assert.match(screen(), /⚡ +History +twins/)
  assert.deepEqual(readState(), {
    version: 1, entries: [project("new"), project("atlas"), adhoc("dev", at("src"), "twins"), project("archived")],
    sessions: { ...sessions, ...added },
  })
  assert.deepEqual(calls(), [LIST])
  press("ctrl+u")
  app.type("no such entry")
  press("ctrl+d")
  await settle()
  assert.equal(readState().entries.length, 4)
})

test("Ctrl-D again removes the next entry, however fast, and from the last one goes up", async (t) => {
  const { context, at, readState } = withHistory(t)
  const { waitFor, press, screen } = launch(context)
  await waitFor("beta")
  press("alt+m")
  await waitFor(HISTORY)
  const uses = readFileSync(at("state/uses"), "utf8")
  press("down", "ctrl+d", "ctrl+d")
  await waitFor("2 items")
  await settle()
  assert.deepEqual(readState().entries, [adhoc("gone", at("src"), "twins"), project("archived")])
  assert.equal(picked(screen()), "archived")
  press("ctrl+d")
  await waitFor(/ 1 item$/m)
  assert.deepEqual(readState().entries, [adhoc("gone", at("src"), "twins")])
  assert.equal(picked(screen()), "twins")
  assert.equal(readFileSync(at("state/uses"), "utf8"), uses)
})

test("Ctrl-D during a refresh removes the entry that was highlighted, or nothing if that has gone", async (t) => {
  for (const gone of [false, true]) {
    const { context, at, writeState, readState, calls } = withHistory(t)
    const { waitFor, until, press, screen } = launch(context)
    await waitFor("beta")
    press("alt+m")
    await waitFor(HISTORY)
    press("down")
    writeFileSync(at("hold"), "")
    press("ctrl+r")
    await until(() => calls().length === 2, "the second list")
    press("ctrl+d")
    const { entries, sessions } = readState()
    const others = entries.filter((_, index) => index !== 1)
    const now = [project("new"), ...(gone ? others : entries)]
    writeState({ entries: now, sessions })
    rmSync(at("hold"))
    await waitFor(/new +✕/)
    await waitFor("4 items")
    await settle()
    assert.deepEqual(readState().entries, [project("new"), ...others])
    assert.equal(picked(screen()), gone ? "new" : "twins")
  }
})

test("Ctrl-X keeps the history unless Clear is chosen, and associations and uses survive", async (t) => {
  const { context, at, readState } = withHistory(t)
  const before = readState()
  const { waitFor, press, sheet, screen } = launch(context)
  await waitFor("beta")
  const uses = readFileSync(at("state/uses"), "utf8")
  press("alt+m")
  for (const answer of [["enter"], ["down", "escape"]]) {
    press("ctrl+x")
    await waitFor("Clear all launch history?")
    assert.match(sheet(), /^Clear all launch history\?\n↵ Keep history \| Clear history\n/)
    press(...answer)
    await settle()
    assert.equal(sheet(), "")
    assert.match(screen(), HISTORY)
    assert.deepEqual(readState(), before)
  }
  press("ctrl+x")
  await waitFor("Clear all launch history?")
  press("down", "enter")
  await waitFor(NO_HISTORY)
  assert.deepEqual(readState(), { ...before, entries: [] })
  assert.equal(readFileSync(at("state/uses"), "utf8"), uses)
})

test("clearing a file that was damaged meanwhile backs it up, says where, and notifies", async (t) => {
  const { context } = withHistory(t)
  const { sent, waitFor, press, screen } = launch(context)
  await waitFor("beta")
  press("alt+m", "ctrl+x")
  await waitFor("Clear all launch history?")
  writeFileSync(context.state.path, "{truncated")
  press("down", "enter")
  await waitFor(NO_HISTORY)
  assert.match(screen(), /Previous session state was damaged or incompatible\./)
  const warning = screen().split(/\n\s*\n/).find((lines) => lines.includes("Backup: "))!
  const backup = warning.replace(/\n\s*/g, "").match(/Backup: (\S+mru\.json\.damaged\.\w+)/)![1]!
  assert.equal(readFileSync(backup, "utf8"), "{truncated")
  assert.equal(sent.length, 1)
})

test("a clear whose directory is moved meanwhile says so, and doesn't notify of damage", async (t) => {
  const { context, at, writeState } = scratch(t)
  writeState({ entries: [project("archived")] })
  const { sent, waitFor, press, screen } = launch(context)
  await waitFor("beta")
  press("alt+m")
  await waitFor(/▌\S +archived/u)
  press("ctrl+x")
  await waitFor("Clear all launch history?")
  const rename = fs.renameSync
  t.mock.method(fs, "renameSync", (from: string, to: string) => {
    rename(at("state"), at("moved"))
    rename(from, to)
  })
  press("down", "enter")
  await waitFor(NO_HISTORY)
  assert.match(screen().replace(/\s+/g, " "), /was moved or replaced during the save\. This change is in the directory that was there before\./)
  assert.deepEqual(JSON.parse(readFileSync(at("moved/mru.json"), "utf8")).entries, [])
  assert.equal(sent.length, 0)
})

test("a removal that can't be saved is reported, and ends the launcher", async (t) => {
  const { context } = withHistory(t)
  const { waitFor, press, run, sheet } = launch(context)
  await waitFor("beta")
  press("alt+m")
  rmSync(context.state.path)
  mkdirSync(context.state.path)
  press("ctrl+d")
  await waitFor("Launch history could not be saved.")
  assert.match(sheet(), /Launch history could not be saved\.\nCouldn't read or verify the existing session state/)
  press("escape")
  assert.equal(await run, 1)
})

test("Ctrl-C cancels the launcher from Edit MRU and its confirmation", async (t) => {
  for (const keys of [[], ["ctrl+x"]]) {
    const { context, calls } = withHistory(t)
    const { waitFor, press, run } = launch(context)
    await waitFor("beta")
    press("alt+m", ...keys)
    await settle()
    press("ctrl+c")
    assert.equal(await run, 0)
    assert.equal(calls().at(-1), FOCUS)
  }
})

// ---- Git ------------------------------------------------------------------------

test("a project at a running session's root stays on home only if it has checkouts to choose from", async (t) => {
  const { context, writeState } = scratch(t)
  const git = ScratchGit.create(t)
  git.install(t)
  const bare = git.bareContainer("container")
  git.addCheckout(bare, "first", "topic")
  const plain = context.definitions.projects.atlas!.root
  const container = git.path("container")
  context.definitions.projects.container = { preset: "dev", name: "Container", root: container }
  writeState({
    entries: [project("atlas"), project("container")],
    sessions: {
      "session:1": { root: plain, preset_id: "dev", origin: project("atlas") },
      "session:2": { root: container, preset_id: "dev", origin: project("container") },
    },
  })
  const { app, waitFor, screen, press } = launch(context)
  await waitFor("beta")
  assert.doesNotMatch(screen(), /atlas/)
  app.type("container")
  await waitFor(/▌\S+ +project: container/)
  assert.match(await waitFor(/Git {7}chosen after Enter/), /1 of 1 usable/)
  assert.equal(says(screen(), "↵"), "Choose a worktree of Container with Dev")

  // Git can't classify the source any more: it's a running root like any other, and can't be replayed.
  writeFileSync(join(container, ".git"), "gitdir: /nowhere")
  press("ctrl+u", "ctrl+r", "alt+m")
  await waitFor(HISTORY)
  app.type("container")
  await waitFor(/▌\S +container +✕/u)
  assert.equal(says(screen(), "↵"), "Explain Container")
  assert.match(screen().replace(/\s+/g, " "), /Couldn't classify the Git repository/)
  press("escape")
  app.type("container")
  await waitFor(/⚡ container/)
  assert.deepEqual(listed(screen()), ["gamma"], "only the session that runs there, which its path finds")
})

test("only the highlighted row's worktree is looked up, and moving on stops it", async (t) => {
  const { context, writeState } = scratch(t)
  const git = ScratchGit.create(t)
  git.install(t)
  for (const name of ["one", "two"]) {
    git.addCheckout(git.bareContainer(name), `${name}-checkout`, "topic")
    context.definitions.projects[name] = { preset: "dev", name, root: git.path(name) }
  }
  writeState({})
  const queries = git.recordGit()
  const { app, waitFor, press } = launch(context)
  await waitFor("beta")
  assert.deepEqual(queries(), [], "home doesn't wait for Git")
  app.type("two")
  await waitFor("Git       chosen after Enter")
  assert.ok(queries().length > 0)
  assert.ok(!queries().some((query) => query.includes(git.path("one"))), "another row was looked up")
  press("ctrl+u")
  await waitFor("Git       —")
})

// ---- What features run on -------------------------------------------------------

/** Open the launcher and run `feature` in place of Clone repo, once home has loaded. */
async function withFeature(t: Cleanup, feature: (app: AppApi) => Promise<unknown>, change: (context: AppContext) => void = () => {}) {
  const tree = scratch(t)
  change(tree.context)
  const launcher = launch(tree.context, { startClone: feature })
  await launcher.waitFor("beta")
  launcher.press("alt+g")
  await settle()
  return { ...tree, ...launcher }
}

test("a feature sees the running sessions and what is known about them, without the host, and every name that's taken", async (t) => {
  let seen: unknown
  const association = { root: "/r", preset_id: "dev", origin: project("atlas") }
  await withFeature(t, async (app) => { seen = structuredClone(app.snapshot) }, (context) => {
    writeFileSync(context.state.path, JSON.stringify({ version: 1, entries: [],
      sessions: { "session:1": association, [HOST]: association, "session:closed": association } }))
  })
  assert.deepEqual(seen, {
    running: [{ session_id: "session:1", label: "beta" }, { session_id: "session:2", label: "gamma" }],
    associations: { "session:1": association },
    labels: ["alpha", "beta", "gamma"],
  })
})

test("a screen that has its result stays drawn, and keys typed meanwhile go to the next one", async (t) => {
  let next!: () => void
  const results: unknown[] = []
  const { app, screen, press, waitFor } = await withFeature(t, async (api) => {
    const name = (lead: string) =>
      createList({ frame: { around: () => ({ rail: [], lead: [{ text: lead }], hints: [] }) }, enterWithoutRow: true })
    results.push(await api.show(name("First › ")))
    await new Promise<void>((resolve) => (next = resolve))
    results.push(await api.show(name("Second › ")))
    results.push(await api.show(name("Third › ")))
  })
  await waitFor("First ›")
  app.type("one")
  press("enter")
  app.type("two")
  press("enter")
  app.type("th")
  await settle()
  assert.match(screen(), /First › one/)
  next()
  await waitFor("Third › th")
  assert.deepEqual(results, [{ key: "enter", query: "one" }, { key: "enter", query: "two" }])
})

// ---- Keys typed while the launcher waits ----------------------------------------

/** A list to type in, with shortcuts as home and Edit MRU have them. */
const field = (rows: string[] = []) => createList({
  rows: (query) => rows.filter((row) => row.includes(query)), enterWithoutRow: true, shortcuts: ["escape", "ctrl+r", "ctrl+d", "alt+g"],
  frame: { around: () => ({ rail: [], hints: [] }) },
})
const question = () => createConfirm("Which one?", [{ value: "no", label: "No" }, { value: "yes", label: "Yes" }])
/** What's typed in the field on display, or undefined if there's none. */
const typedIn = (screen: string) => /⚡ ?(.*?)(?: {3,}|$)/m.exec(screen)?.[1]

/**
 * A feature that stops where the test types: before a wait, during it and after it, for each of `waits`. Then it shows the
 * screens, one after the other. `go` lets it go on, and `results` gets what the waits and the screens end with.
 */
async function behindWaits(t: Cleanup, waits: { unwinds?: boolean; delayMs?: number }[], screens: (api: AppApi) => Screen<any>[]) {
  let resume!: () => void
  const pause = () => new Promise<void>((resolve) => (resume = resolve))
  const results: unknown[] = []
  const launcher = await withFeature(t, async (api) => {
    for (const options of waits) {
      await pause()
      results.push((await api.wait({ hint: "Looking.", ...options, task: pause })).dismissed ? "dismissed" : "answered")
      await pause()
    }
    for (const screen of screens(api)) results.push(await api.show(screen))
  })
  const go = async () => {
    resume()
    await settle()
  }
  return { ...launcher, results, go }
}

test("text typed around and during waits is in the next screen's field, in order, with its edits and moves", async (t) => {
  for (const delayMs of [500, 0]) { // before the hint is due, and once it's there
    const { app, go, press, results, screen } = await behindWaits(t, [{ delayMs }, { unwinds: true, delayMs }],
      () => [field(["worktree one", "worktree two", "worktree three", "other"])])
    app.type("x")
    await go() // into the first wait
    press("ctrl+u", "w", "r")
    await go() // out of it
    press("left", "o")
    await go()
    press("end", "q", "backspace")
    await go() // into the second one
    app.input("\x1b[200~ktr\x1b[201~") // pasted
    await go()
    press("e", "e", "down", "ctrl+n", "up")
    await go() // to the list
    assert.equal(typedIn(screen()), "worktree")
    assert.deepEqual(results, ["answered", "answered"])
    press("enter")
    await settle()
    assert.deepEqual(results.at(-1), { key: "enter", query: "worktree", row: "worktree two" })
  }
})

test("what was typed before a screen was there decides nothing on it, and what follows such a key is dropped", async (t) => {
  const keys = ["enter", "escape", "tab", "ctrl+r", "ctrl+d", "alt+g"]
  const cases = [["enter", "before"], ...keys.map((key) => [key, "during"]), ["enter", "after"], ["escape", "after"]] as const
  for (const [key, when] of cases) {
    const { app, go, press, results, screen } = await behindWaits(t, [{ unwinds: true }], () => [field(["beta", "gamma"])])
    for (const now of ["before", "during", "after"]) {
      if (now === when) {
        app.type("ga")
        press(key, "down")
        app.type("mma")
      }
      await go()
    }
    assert.equal(typedIn(screen()), "ga", `${key} ${when} the wait`)
    assert.deepEqual(results, ["answered"])
    press("enter")
    await settle()
    assert.deepEqual(results.at(-1), { key: "enter", query: "ga", row: "gamma" })
  }
})

test("what has no text field gets nothing of what was typed during a wait, and nothing is kept for the screen after it", async (t) => {
  const around = () => ({ rail: [], lead: [{ text: "Read this" }], hints: [] })
  const screens = {
    "Read this": () => createList({ enterWithoutRow: true, frame: { field: false, around } }), // as the branch screens' reviews are
    "It failed.": () => createMessage(["It failed."], ["back", "retry"]),
    "Which one?": question,
  }
  const ends = [{ key: "enter", query: "" }, "back", "no"]
  for (const [nth, [says, first]] of Object.entries(screens).entries()) {
    const { app, go, press, results, screen, waitFor } = await behindWaits(t, [{}], () => [first(), field()])
    await go()
    press("down")
    app.type("br")
    await go()
    app.type("x")
    await go()
    await waitFor(says)
    assert.deepEqual(results, ["answered"])
    press("enter")
    await settle()
    assert.deepEqual(results, ["answered", ends[nth]])
    assert.equal(typedIn(screen()), "")
  }
})

test("two waits in a row count as one, but an Esc that the first one ignored doesn't stop the second", async (t) => {
  const { app, go, press, results, screen } = await behindWaits(t, [{ unwinds: true }, {}], () => [field()])
  await go() // into the first wait
  app.type("one")
  press("escape")
  app.type("two")
  await go() // out of it
  app.type("three")
  await go()
  app.type("four")
  await go() // into the second one
  app.type("five")
  await go()
  await go() // to the list
  assert.deepEqual(results, ["answered", "answered"])
  assert.equal(typedIn(screen()), "one")
})

test("a dismissed wait leaves nothing of what was typed, and an Enter after it decides nothing either", async (t) => {
  for (const typed of ["before", "during"]) {
    const { app, go, press, results, screen, until } = await behindWaits(t, [{}], () => [field()])
    if (typed === "during") await go()
    app.type("one")
    press("escape")
    if (typed === "before") await go()
    await until(() => results.length > 0, "the wait's outcome")
    press("enter")
    await go()
    assert.deepEqual(results, ["dismissed"], typed)
    assert.equal(typedIn(screen()), "", typed)
  }
})

test("clicks, the wheel, what the terminal reports and keys without a use do nothing on the next screen, and don't end what's typed", async (t) => {
  const { app, go, press, results, screen } = await behindWaits(t, [{}], () => [field(["one", "two", "three"])])
  await go()
  app.type("o")
  for (const [x, y] of [[4, 6], [4, 6], [4, 7]] as const) app.click(x, y)
  app.wheel(4, 6, "down")
  app.input("\x1b]11;rgb:1111/1111/1111\x07") // its background
  press("f1", "shift+down")
  app.type("n")
  await go()
  await go()
  assert.equal(typedIn(screen()), "on")
  assert.deepEqual(results, ["answered"])
})

test("on the folder screen, text typed during a wait may enter a folder, but no key goes or creates anything", async (t) => {
  const { home, at, make, context } = scratchHome(t)
  make("vex/fe/", "vex/web/", "other/")
  const after = async (type: (launcher: { type: (text: string) => void; press: (...keys: string[]) => void }) => void) => {
    const { app, go, press, results } = await behindWaits(t, [{}], () => {
      const folders = createFolders({ context: context(), state: { folder: home, text: "" }, steps: () => [] })
      t.after(folders.leave)
      return [folders]
    })
    await go()
    type({ type: app.type, press })
    await go()
    await go()
    assert.deepEqual(results, ["answered"])
    return folderOf(app)
  }
  assert.equal(await after(({ type }) => type("vex/f")), "~/vex/f")
  assert.equal(await after(({ type, press }) => (type("vr"), press("backspace"), type("ex"))), "~/vex")
  for (const key of ["left", "backspace"]) {
    assert.equal(await after(({ type, press }) => (type("vex/"), press(key), type("x"))), "~/vex/", key)
  }
  assert.equal(await after(({ type, press }) => (press("down", "right"), type("x"))), "~/")
  assert.equal(await after(({ type, press }) => (type("new"), press("alt+n"), type("x"))), "~/new")
  assert.equal(existsSync(at("new")), false)
})

test("the clone form's field takes what was typed during a wait", async (t) => {
  const { app, go, press, results, screen } = await behindWaits(t, [{}], (api) => [createCloneForm(api)])
  await go()
  app.type("acme/widget")
  press("enter")
  await go()
  await go()
  assert.match(screen(), /github\.com\/acme\/widget/)
  assert.deepEqual(results, ["answered"])
})

test("without a wait, a confirmation still takes all keys typed ahead, as any screen but a message", async (t) => {
  let go!: () => void
  const answers: unknown[] = []
  const { press, until } = await withFeature(t, async (api) => {
    await new Promise<void>((resolve) => (go = resolve))
    answers.push(await api.show(question()))
  })
  press("down", "enter")
  go()
  await until(() => answers.length > 0, "an answer")
  assert.deepEqual(answers, ["yes"])
})

// ---- Sheets over a screen -------------------------------------------------------

test("a message comes over the screen it's about, which stays there, and gets no cursor, keys or clicks", async (t) => {
  const { context } = scratch(t)
  const { app, requests, waitFor, screen, sheet, until, press } = launch(context)
  await waitFor("beta")
  app.type("broken")
  await waitFor("Missing layout: gone")
  const [before, cursor] = [screen(), app.frame.cursor]
  assert.notEqual(cursor, null)

  press("enter")
  await waitFor("Unavailable: broken")
  assert.equal(sheet(), "✕  Unavailable: broken: Missing layout: gone\n↵ b back | esc dismiss")
  assert.match(screen(), /⚡ broken +1 item\n/)
  assert.match(screen(), /Explain Broken/)
  assert.equal(app.frame.cursor, null)

  app.type("x")
  press("tab", "ctrl+r", "alt+g")
  const { x: rowX, y: rowY } = app.find("⌃ R refresh")!
  app.click(rowX, rowY)
  app.click(3, 1)
  assert.match(sheet(), /Unavailable: broken/)
  press("b")
  await until(() => sheet() === "", "home again")
  assert.equal(screen(), before)
  assert.deepEqual(app.frame.cursor, cursor)
  assert.deepEqual(requests, [])
})

test("sheets that follow each other are over the same screen", async (t) => {
  let answer!: () => void
  const { sheet, waitFor, screen, press } = await withFeature(t, async (api) => {
    const around = () => ({ rail: [], lead: [{ text: "Name › " }], hints: [] })
    await api.show(createList({ frame: { around }, query: "fig", enterWithoutRow: true }))
    await api.wait({ hint: "Asking for it.", delayMs: 0, task: () => new Promise<void>((resolve) => (answer = resolve)) })
    await api.error(["It failed."], ["retry"])
    await api.show(createConfirm("Try something else?", [{ value: "no", label: "No" }]))
  })
  await waitFor("Name › fig")
  press("enter")
  await waitFor("Asking for it.")
  assert.match(sheet(), /^\S +Asking for it\.\nesc dismiss$/)
  assert.match(screen(), /Name › fig/)
  answer()
  await waitFor("It failed.")
  assert.doesNotMatch(screen(), /Asking for it/)
  assert.match(screen(), /Name › fig/)
  press("r")
  await waitFor("Try something else?")
  assert.doesNotMatch(screen(), /It failed/)
  assert.match(screen(), /Name › fig/)
})

test("a list under a sheet is drawn with its new rows, and the sheet stays over it", async (t) => {
  const { context } = scratch(t)
  let rows = ["one"]
  const list = createList({ rows: () => rows, frame: { around: () => ({ rail: [], hints: [] }) } })
  const { sheet, waitFor, press } = launch(context, { startClone: async (api) => {
    void api.show(list)
    await api.explain("Read me.")
  } })
  await waitFor("beta")
  press("alt+g")
  await waitFor("Read me.")
  rows = ["two"]
  list.refresh()
  await waitFor("two")
  assert.match(sheet(), /^! {2}Read me\.\n/)
})

test("an Enter that home holds for its rows does nothing once an error comes instead", async (t) => {
  const { context, at } = scratch(t)
  const { requests, screen, waitFor, press } = launch(context)
  await waitFor("beta")
  writeFileSync(at("hold"), "")
  press("ctrl+r", "enter")
  writeFileSync(at("fail"), "gone")
  rmSync(at("hold"))
  await waitFor("Couldn't prepare Home.")
  await settle()
  assert.deepEqual(requests, [])
  assert.match(screen(), /⚡/, "home is still under it")
})

test("a click does what a sheet's button says", async (t) => {
  const actions: string[] = []
  const { app, waitFor, run, calls } = await withFeature(t, async (api) => {
    actions.push(await api.error(["Round 1"], ["back", "retry"]))
    await api.explain("Round 2")
    actions.push("explained")
    await api.explain("Round 3")
    actions.push("explained again")
  })
  for (const [text, label] of [["Round 1", "r retry"], ["Round 2", "↵ esc b back"], ["Round 3", "⌃ C cancel"]] as const) {
    await waitFor(text)
    const { x, y } = app.find(label)!
    app.click(x, y)
  }
  assert.equal(await run, 0)
  assert.deepEqual(actions, ["retry", "explained"])
  assert.deepEqual(calls(), [LIST, FOCUS])
})

test("nothing is drawn any more once the launcher is done, also if a wait was on display", async (t) => {
  const { context } = scratch(t)
  const { frames, screen, until, waitFor, press, run } = launch(context, {
    startClone: (api) => api.wait({ hint: "Asking for it.", delayMs: 0, task: () => new Promise(() => {}) }).then(() => api.dismiss()),
  })
  await waitFor("beta")
  press("alt+g")
  await waitFor("Asking for it.")
  const before = frames()
  await until(() => (screen(), frames() > before + 2), "the spinner's turns")
  press("escape")
  assert.equal(await run, 0)
  screen()
  const last = frames()
  await sleep(350)
  screen()
  assert.equal(frames(), last)
})

test("keys typed ahead can't close a message unread", async (t) => {
  const actions: string[] = []
  let go!: () => void
  const { waitFor, press } = await withFeature(t, async (api) => {
    await new Promise<void>((resolve) => (go = resolve))
    actions.push(await api.error(["Read me."], ["back"]))
  })
  press("enter", "b")
  go()
  await waitFor("Read me.")
  await settle()
  assert.deepEqual(actions, [])
  press("b")
  await settle()
  assert.deepEqual(actions, ["back"])
})

test("errors return the chosen action, and a dismissed one exits with 1 after restoring the focus", async (t) => {
  const actions: string[] = []
  const { waitFor, press, run, calls } = await withFeature(t, async (api) => {
    for (let round = 0; round < 3; round++) actions.push(await api.error([`Round ${round}`], ["back", "retry"]))
  })
  for (const [round, key] of ["r", "b", "ctrl+c"].entries()) {
    await waitFor(`Round ${round}`)
    press(key)
  }
  assert.equal(await run, 1)
  assert.deepEqual(actions, ["retry", "back"])
  assert.deepEqual(calls(), [LIST, FOCUS])
})

test("a retained panel can exit with 0, and a released focus is never asked for again", async (t) => {
  const { waitFor, press, run, calls, sheet } = await withFeature(t, async (api) => {
    api.releaseFocus()
    return api.fail(["Switched.", undefined, ""], { exitCode: 0 })
  })
  await waitFor("Switched.")
  assert.equal(sheet(), "!  Switched.\n↵ esc dismiss")
  press("escape")
  assert.equal(await run, 0)
  assert.deepEqual(calls(), [LIST])
})

test("exit() doesn't ask for focus, and nothing after it runs", async (t) => {
  let after = false
  const { run, calls } = await withFeature(t, async (api) => {
    await api.exit()
    after = true
  })
  assert.equal(await run, 0)
  await settle()
  assert.equal(after, false)
  assert.deepEqual(calls(), [LIST])
})

test("a feature that throws is reported instead of leaving a dead screen", async (t) => {
  const { waitFor, press, run, sheet } = await withFeature(t, async () => { throw new Error("a bug") })
  await waitFor("The launcher failed.")
  assert.match(sheet(), /The launcher failed\.\na bug/)
  press("escape")
  assert.equal(await run, 1)
})

test("a wait returns the answer, or the task's error", async (t) => {
  const seen: unknown[] = []
  const { until } = await withFeature(t, async (api) => {
    seen.push(await api.wait({ hint: "x", task: async () => 7 }))
    await api.wait({ hint: "x", task: async () => { throw new Error("refused") } }).catch((error: Error) => seen.push(error.message))
  })
  await until(() => seen.length > 1, "both outcomes")
  assert.deepEqual(seen, [{ dismissed: false, value: 7 }, "refused"])
})

test("a wait keeps the last screen until its hint is due, and Esc stops only the waiting", async (t) => {
  let signal: AbortSignal | undefined
  const seen: unknown[] = []
  const { app, until, waitFor, press, screen, sheet } = await withFeature(t, async (api) => {
    seen.push(await api.wait({
      hint: "Waiting for app switch.",
      task: (given) => {
        signal = given
        return new Promise(() => {}) // never answers, and ignores the signal
      },
    }))
  })
  const before = screen()
  assert.match(before, /beta/)
  assert.equal(sheet(), "")
  assert.notEqual(app.frame.cursor, null)
  press("down", "x", "enter")
  assert.equal(screen(), before)
  await waitFor("Waiting for app switch.")
  assert.match(sheet(), /^\S +Waiting for app switch\.\nesc dismiss$/)
  assert.equal(app.frame.cursor, null)
  assert.equal(signal!.aborted, false)
  press("escape")
  await until(() => sheet() === "", "home again")
  assert.equal(screen(), before)
  assert.equal(signal!.aborted, true)
  assert.deepEqual(seen, [{ dismissed: true }])
})

test("an Esc typed before the request was sent stops it", async (t) => {
  let sent = false
  const seen: unknown[] = []
  let go!: () => void
  const { press, until } = await withFeature(t, async (api) => {
    await new Promise<void>((resolve) => (go = resolve))
    seen.push(await api.wait({ hint: "x", task: async () => { sent = true } }))
  })
  press("x", "escape")
  go()
  await until(() => seen.length > 0, "the wait's outcome")
  assert.deepEqual(seen, [{ dismissed: true }])
  assert.equal(sent, false)
})

test("work that unwinds ends with Ctrl-C only, and wait() returns after it has", async (t) => {
  const log: string[] = []
  const task = (signal: AbortSignal) => new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => setTimeout(() => {
      log.push("unwound")
      reject(signal.reason)
    }, 30))
  })
  const { waitFor, press, run, sheet } = await withFeature(t, async (api) => {
    const cloned = await api.wait({ hint: "Cloning it", delayMs: 0, unwinds: true, task })
    log.push(`dismissed: ${cloned.dismissed}`)
    return api.dismiss()
  })
  await waitFor("Cloning it")
  assert.match(sheet(), /^\S +Cloning it\n⌃ C cancel$/)
  press("escape", "enter")
  await sleep(50)
  assert.deepEqual(log, [])
  press("ctrl+c")
  assert.equal(await run, 0)
  assert.deepEqual(log, ["unwound", "dismissed: true"])
})

test("a second Ctrl-C doesn't exit before the work has unwound", async (t) => {
  let unwound = false
  const { waitFor, press, run } = await withFeature(t, (api) => api.wait({
    hint: "Cloning it", delayMs: 0, unwinds: true,
    task: (signal) => new Promise<never>((_, reject) => signal.addEventListener("abort", () => setTimeout(() => {
      unwound = true
      reject(signal.reason)
    }, 100))),
  }), (context) => { delete context.returnBlock })
  await waitFor("Cloning it")
  press("ctrl+c")
  await settle()
  press("ctrl+c")
  assert.equal(await run, 0)
  assert.equal(unwound, true)
})

test("a closing pane lets pending work unwind, and asks nothing of Rex", async (t) => {
  let unwound = false
  const { waitFor, controller, calls } = await withFeature(t, (api) => api.wait({
    hint: "Cloning it", delayMs: 0, unwinds: true,
    task: (signal) => new Promise<never>((_, reject) => signal.addEventListener("abort", () => setTimeout(() => {
      unwound = true
      reject(signal.reason)
    }, 20))),
  }))
  await waitFor("Cloning it")
  await controller.hangUp()
  assert.equal(unwound, true)
  assert.deepEqual(calls(), [LIST])
})

test("notifyDamage tells the user once", async (t) => {
  const told: boolean[] = []
  const { sent } = await withFeature(t, async (api) => { told.push(api.notifyDamage(), api.notifyDamage()) })
  assert.deepEqual(told, [true, false])
  assert.equal(sent.length, 1)
})

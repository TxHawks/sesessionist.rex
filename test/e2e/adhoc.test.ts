// Ad hoc drafts as the Rex action opens them, from home to the launched session: the bundle in a PTY, a stand-in rex and
// a stand-in zoxide. More of the launch itself is in test/e2e/launch.test.ts.
// Fixture evidence only: no real Rex, and never the user's zoxide.
// Some of this repeats unit tests, because only the e2e tests ever run against the native build.
import assert from "node:assert/strict"
import fs from "node:fs"
import { test } from "node:test"
import { readUses } from "../../src/state/uses.ts"
import type { Definitions, Origin } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, createFixture, until } from "../support/fixture.ts"
import { writeProgram } from "../support/stand-in.ts"
import type { App } from "../support/terminal.ts"

const LIST = ["api", "call", "session.list"]
const FOCUS = ["focus", "-s", HOST_SESSION, RETURN_BLOCK]
const READY = "● running" // the first row's details: the sessions are there

function launcher(t: Parameters<typeof createFixture>[0]) {
  const fx = createFixture(t)
  const home = (...parts: string[]) => fx.path("home", ...parts)
  const base = (...parts: string[]) => home("sources", ...parts)
  fs.mkdirSync(base())
  const definitions: Definitions = {
    version: 1, projects: {},
    presets: { dev: { base_dir: base(), tabs: [{ layout: {} }] }, plain: { tabs: [{ layout: {} }] } },
  }
  const zoxide = (script: string) =>
    writeProgram(fx.path("bin/zoxide"), `echo "$*" >>'${fx.path("zoxide-calls")}'\n${script}\n`)
  return {
    fx, home, base, definitions,
    stateFile: fx.path("state/rex/sesessionist/mru.json"),
    async open() {
      const args = ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
        "--definitions", JSON.stringify(definitions)]
      const app = fx.spawnApp({ args, cols: 160 })
      await app.waitFor(READY)
      return app
    },
    zoxide,
    zoxideLists(...directories: string[]) {
      fs.writeFileSync(fx.path("zoxide-list"), directories.map((path) => `${path}\n`).join(""))
      zoxide(`/bin/cat '${fx.path("zoxide-list")}'`)
    },
    /** It asked Rex for the sessions and for the old focus only, and saved nothing but that it was opened. */
    assertOnlyDismissed() {
      assert.deepEqual(fx.calls().map((call) => call.args), [LIST, FOCUS])
      assert.deepEqual(fs.readdirSync(fx.path("state/rex/sesessionist")), ["uses"])
    },
  }
}

/** Wait for the name's field to hold exactly this text. What's beside it says that it's a free name. */
const named = (app: App, text: string) => app.waitFor((lines) => lines.some((line) => /● +Name/.test(line)) &&
  lines.some((line) => /⚡.?(.*?) {2,}✓ free *$/.exec(line)?.[1]!.slice(1) === text.trimEnd()))
/** Wait for the list of layouts to have this row highlighted. */
const layout = (app: App, name: string) => app.waitFor(`Use ${name} in `)
/** Wait for the folder screen to be here, with this typed: "~/sources/api". The emulator gives ⚡ one cell, tui two. */
const folder = (app: App, text: string) =>
  app.waitFor((lines) => lines.some((line) => /● +Folder|› Folder/.test(line)) &&
    lines.some((line) => {
      const [, after] = line.split(/⚡.? +/)
      return after?.startsWith(text) && /^(find a folder|  |[-\w]* {2,}| ?$)/.test(after.slice(text.length))
    }))
/** Wait for the highlighted row to read exactly this, besides its icon and what's beside it. */
const highlighted = (app: App, text: string) =>
  app.waitFor((lines) => lines.some((line) => line.split("▌")[1]?.replace(/^\S +/u, "").split(/ {2,}/)[0]!.trim() === text))

async function choosePreset(app: App, name: string) {
  app.press("ctrl+u")
  app.write(name)
  await app.waitFor(`Choose a folder for ${name}`)
  app.press("enter")
  await app.waitFor("Folder")
}

test("going through folders creates nothing, Back resumes the draft, and Ctrl-C keeps what was made", async (t) => {
  const { base, open, assertOnlyDismissed } = launcher(t)
  fs.mkdirSync(base("api $(: >pwned)"))
  const app = await open()
  await choosePreset(app, "dev")
  await folder(app, "~/sources/")
  app.write("ap")
  await highlighted(app, "api $(: >pwned)")
  await app.waitFor(/Create ~\/sources\/ap +⌥ N/)
  app.press("right")
  await folder(app, "~/sources/api $(: >pwned)/")
  assert.deepEqual(fs.readdirSync(base()), ["api $(: >pwned)"])

  app.write("new one")
  await highlighted(app, "Create ~/sources/api $(: >pwned)/new one")
  assert.deepEqual(fs.readdirSync(base("api $(: >pwned)")), [])
  app.press("enter")
  await named(app, "new one")
  await app.waitFor("Folder    ~/sources/api $(: >pwned)/new one")

  app.write(" edited")
  await named(app, "new one edited")
  app.press("esc")
  await folder(app, "~/sources/api $(: >pwned)/new one")
  await highlighted(app, "new one")
  app.press("esc")
  await app.waitFor("Choose a folder for dev")
  app.press("enter")
  await highlighted(app, "new one")
  app.press("enter")
  await named(app, "new one edited")
  app.press("ctrl+c")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(fs.readdirSync(base("api $(: >pwned)")), ["new one"])
  assertOnlyDismissed()
})

test("creating stops if the reviewed parent was replaced, and what was typed is still there", async (t) => {
  const { base, open } = launcher(t)
  fs.mkdirSync(base("parent"))
  const app = await open()
  await choosePreset(app, "dev")
  app.write("~/sou/par/new")
  await highlighted(app, "Create ~/sources/parent/new")
  fs.renameSync(base("parent"), base("moved"))
  fs.mkdirSync(base("parent"))
  app.press("enter")
  await app.waitFor((lines) => lines.join(" ").includes(`Parent directory changed; review the path before creating: ${base("parent/new")}`))
  app.press("b")
  await folder(app, "~/sou/par/new")
  await highlighted(app, "Create ~/sources/parent/new")
  assert.deepEqual([fs.readdirSync(base("parent")), fs.readdirSync(base("moved"))], [[], []])
})

test("Alt-Z on home goes through a folder that zoxide knows, a layout and a name, and Back returns through each of them", async (t) => {
  const { fx, base, open, zoxideLists, assertOnlyDismissed } = launcher(t)
  fs.mkdirSync(fx.path("far/work"), { recursive: true })
  const link = fx.path("far/jump $(: >pwned)")
  fs.symlinkSync(fx.path("far/work"), link)
  zoxideLists(base(), link)
  const app = await open()
  app.press("alt+z")
  await folder(app, "~/")
  app.write("far/w")
  await highlighted(app, fx.path("far/work"))
  app.press("enter")
  await app.waitFor(`Folder    ${fx.path("far/work")}`)
  await layout(app, "dev")
  app.press("down")
  await layout(app, "plain")
  app.press("enter")
  await named(app, "work")

  app.press("esc")
  await layout(app, "plain")
  app.press("esc")
  await highlighted(app, fx.path("far/work"))
  app.press("esc")
  await app.waitFor(READY)
  app.press("esc")
  assert.equal(await app.waitExit(), 0)
  assert.equal(fs.readFileSync(fx.path("zoxide-calls"), "utf8"), "query --list\n")
  assertOnlyDismissed()
})

// ---- The launch ------------------------------------------------------------------

test("a directory made while browsing, a preset and a name launch one session, saved before its focus is asked for", async (t) => {
  const { fx, home, definitions, stateFile, open } = launcher(t)
  definitions.presets.review = { label: "Review desk", tabs: [
    { label: "Editor", layout: { split: "columns", ratio: 0.7, first: { label: "notes" }, second: {} } }, { layout: {} },
  ] }
  const saved = fx.recordPublications(stateFile)
  const app = await open()
  app.press("alt+z") // there is no zoxide
  await folder(app, "~/")
  app.write("sou/new $(: >pwned)")
  const source = home("sources", "new $(: >pwned)")
  await highlighted(app, "Create ~/sources/new $(: >pwned)")
  app.press("enter")
  await app.waitFor("Which layout?")
  app.write("desk")
  await app.waitFor(/▌.*Review desk +review · 2 tabs, 3 panes/)
  app.press("enter")
  await named(app, "new $(: >pwned)")
  app.press("ctrl+u")
  app.write("  ☀ Tuesday ")
  await named(app, "  ☀ Tuesday ")

  const focus = fx.hold("focus")
  app.press("enter")
  await focus.reached()
  const origin: Origin = { kind: "adhoc", preset_id: "review", source_dir: source, base_name: "☀ Tuesday" }
  const history = { version: 1, entries: [origin], sessions: { "session:created-1": { root: source, preset_id: "review", origin } } }
  assert.deepEqual(saved().map((state) => JSON.parse(state)), [history])
  await focus.release()
  assert.equal(await app.waitExit(), 0)

  const block = { flavor: "com.superlogical.terminal.shell", options: { cwd: source } }
  const [opening, checking, create, ...handoff] = fx.calls().map((call) => call.args)
  assert.deepEqual([opening, checking], [LIST, LIST])
  assert.deepEqual([create!.slice(0, 3), create!.length], [["api", "call", "session.create"], 4])
  assert.deepEqual(JSON.parse(create![3]!), {
    label: "☀ Tuesday",
    initial_windows: [
      { window_label: "Editor", layout: { split: { direction: "horizontal", ratio: 0.7,
        before: { block: { ...block, label: "notes" } }, after: { block } } } },
      { window_label: "Tab 2", layout: { block } },
    ],
  })
  assert.deepEqual(handoff, [["focus", "-s", "session:created-1", "block:created-1-0-0"],
    ["do", "session.select", "session_id=session:created-1"]])
  assert.equal(fx.selected(), "session:created-1")
  assert.deepEqual(saved().length, 1, "saved again")
  assert.deepEqual(JSON.parse(fs.readFileSync(stateFile, "utf8")), history)
  assert.deepEqual(readUses(stateFile).uses.map(({ presetId }) => presetId), ["review", undefined, undefined],
    "the layout has a use, and so do the new session and the one that the launcher was opened in")
  assert.deepEqual(fs.readdirSync(source), [])
})

test("a directory the draft created is refused once another one is in its place, and nothing is saved", async (t) => {
  const { base, open, assertOnlyDismissed } = launcher(t)
  const source = base("fresh")
  const app = await open()
  await choosePreset(app, "dev")
  app.write("fresh")
  await highlighted(app, "Create ~/sources/fresh")
  app.press("enter")
  await named(app, "fresh")
  fs.renameSync(source, base("moved"))
  fs.mkdirSync(source)
  fs.writeFileSync(base("fresh", "theirs"), "")
  app.press("enter")
  const shown = (await app.waitFor("Created directory was replaced")).filter(Boolean).join("\n")
  // No Retry or Back: neither could bring back the directory that was reviewed.
  assert.equal(shown, `!  Couldn't launch from ${source} with layout dev.\nDirectory created: ${source}\n` +
    `Created directory was replaced: ${source}\nNo session creation was requested this time.\n↵ esc dismiss`)
  app.write("rb")
  app.press("esc")
  assert.equal(await app.waitExit(), 1)
  assertOnlyDismissed()
  assert.deepEqual([fs.readdirSync(source), fs.readdirSync(base("moved"))], [["theirs"], []])
})

// ---- Zoxide ----------------------------------------------------------------------

test("a missing or failing zoxide says so, and the screen works", async (t) => {
  const { open, zoxide } = launcher(t)
  for (const [prepare, reason] of [
    [() => {}, "zoxide not found on PATH."],
    [() => zoxide("printf 'broken \\033[31mdatabase\\n' >&2; exit 1"), "zoxide query failed (exit 1). broken database"],
  ] as const) {
    prepare()
    const app = await open()
    app.press("alt+z")
    await app.waitFor(reason)
    app.press("enter")
    await app.waitFor("Folder    ~/sources")
    app.press("ctrl+c")
    assert.equal(await app.waitExit(), 0)
  }
})

test("without layouts, Alt-Z explains itself and Esc returns to home", async (t) => {
  const { definitions, open } = launcher(t)
  definitions.presets = {}
  const app = await open()
  app.press("alt+z")
  await app.waitFor("No layouts are defined. A folder alone cannot launch a session.")
  app.press("esc")
  await app.waitFor(READY)
  app.press("esc")
  assert.equal(await app.waitExit(), 0)
})

test("a zoxide that hangs is stopped when the launcher closes, on the folder screen or after it", async (t) => {
  const { fx, open, zoxide } = launcher(t)
  const file = (name: string) => fx.path(`zoxide-${name}`)
  // The terminal's own hang-up isn't enough: the Startup command's shell goes on in the same one.
  zoxide(`trap '' HUP; trap 'echo >"${file("stopped")}"; exit 1' TERM
echo >'${file("started")}'
n=0; while [ $((n += 1)) -le 1500 ]; do /bin/sleep 0.02; done`)
  for (const go of [async () => {}, async (app: App) => {
    app.press("enter")
    await app.waitFor("Which layout?")
  }]) {
    const app = await open()
    app.press("alt+z")
    await folder(app, "~/")
    await until(() => fs.existsSync(file("started")), "zoxide")
    await go(app)
    app.press("ctrl+c")
    assert.equal(await app.waitExit(), 0)
    await until(() => fs.existsSync(file("stopped")), "its end")
    for (const name of ["started", "stopped"]) fs.rmSync(file(name))
  }
})

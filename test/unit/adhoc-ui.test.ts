// The ad hoc draft on a test screen, opened from the real home: real directories, stand-ins for rex and zoxide, and
// recorders in place of the launch and the clone. It's about what the draft asks to launch, with which created directory. The
// folder screen itself is in folders-ui.test.ts, and what the layout and the name screens say in draft-ui.test.ts.
import assert from "node:assert/strict"
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, rmdirSync,
  symlinkSync, unlinkSync, writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi, AppContext } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { LaunchRequest } from "../../src/app/hooks/launch.ts"
import type { Definitions } from "../../src/types.ts"
import type { Step } from "../../src/ui/draft.ts"
import { frontOf } from "../support/sheet.ts"
import { writeProgram } from "../support/stand-in.ts"
import { clickRail, detailsOf, folderOf, markedIn, railOf, rowsOf, settle } from "../support/screen.ts"

interface Cleanup { after(fn: () => void): void }

// If the launcher ever searched this instead of its own PATH, it mustn't find the user's zoxide.
process.env.PATH = "/usr/bin:/bin"

const HOST = "session:host"
const TABS = [{ layout: {} }]

/** `dev` starts at home/sources, `plain` at home, and so does ⌥ F. PATH has no zoxide until a test adds the stand-in. */
function scratch(t: Cleanup) {
  const root = realpathSync(mkdtempSync("/tmp/sst-adhoc-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const at = (...parts: string[]) => join(root, ...parts)
  const home = (...parts: string[]) => at("home", ...parts)
  const base = (...parts: string[]) => home("sources", ...parts)
  for (const directory of [base(), at("bin"), at("state")]) mkdirSync(directory, { recursive: true })
  writeFileSync(at("calls"), "")
  writeProgram(at("rex"), `shift 5
echo "$*" >>'${at("calls")}'
[ "$1" = focus ] || echo '{"sessions":[{"session_id":"session:1","label":"beta"}]}'
`)
  const definitions: Definitions = {
    version: 1, projects: {},
    presets: { dev: { base_dir: base(), tabs: TABS }, plain: { tabs: TABS } },
  }
  const context: AppContext = {
    env: { PATH: at("bin") }, home: home(), rex: { server: "unix:///x", client: "client:1", bin: at("rex") }, definitions,
    state: { path: at("state/mru.json") }, jobs: { dir: at("jobs"), argv0: [] },
    hostSession: HOST, returnBlock: "block:work",
  }
  const zoxide = (script: string) =>
    writeProgram(at("bin/zoxide"), `[ "$*" = "query --list" ] || exit 9\n${script}\n`)
  return {
    at, home, base, context, zoxide,
    zoxideLists(...directories: string[]) {
      writeFileSync(at("list"), directories.map((path) => `${path}\n`).join(""))
      zoxide(`/bin/cat '${at("list")}'`)
    },
    calls: () => readFileSync(at("calls"), "utf8").split("\n").filter(Boolean),
  }
}

/** Wait for what shows on no screen. The limit only detects a hang. */
async function until(check: () => boolean, what: () => string): Promise<void> {
  const deadline = Date.now() + 10_000
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`never happened: ${what()}`)
    await sleep(5)
  }
}

/** Open the launcher on home, and wait for its rows. A launch and a clone only go back. */
async function launcher(context: AppContext) {
  const launches: LaunchRequest[] = []
  /** The steps that each launch says came before it. */
  const steps: unknown[] = []
  /** Where the next launches go back to: a step that was clicked after the name. */
  const ends: Step[] = []
  /** With which layout Clone repo was asked for. */
  const clones: unknown[] = []
  const controller = createController(context, {
    hooks: {
      async launch(_app: AppApi, request) {
        const { asked, ...launch } = request.kind === "adhoc" ? request : { ...request, asked: undefined }
        steps.push(asked)
        launches.push(launch)
        return ends.shift() ?? "back"
      },
      startClone: async (_app, presetId) => (clones.push(presetId), "back"),
    },
  })
  let code: number | undefined
  const run = controller.run().then((result) => (code = result))
  const app = createTestApp({ view: controller.view, keys: controller.keys, columns: 200, rows: 40, mouse: true })
  const screen = () => frontOf(app).map((line) => line.trimEnd()).join("\n").trimEnd()
  const rest = () => settle(app)
  const press = async (...keys: string[]) => {
    for (const key of keys) {
      app.press(key)
      await new Promise(setImmediate)
    }
    rest()
  }
  const waitFor = (text: string) => until(() => (rest(), screen().includes(text)), () => `${text}\n${screen()}`)
  /** The step that the screen asks for: Folder, Layout or Name. */
  const step = () => railOf(app).find((line) => line.startsWith("● "))?.slice(2)
  const driver = {
    app, launches, steps, ends, clones, run, code: () => code, screen, press, waitFor,
    /** Replace the field's text. */
    async retype(text: string) {
      await press("ctrl+u")
      app.type(text)
      rest()
    },
    /** Click on a step in the rail. */
    async click(step: string) {
      clickRail(app, step)
      await press() // let the launcher go on
      await new Promise(setImmediate)
      rest()
    },
    async choosePreset(name: string) {
      await driver.retype(name)
      await waitFor(`Choose a folder for ${name}`)
      await press("enter")
      assert.equal(step(), "Folder")
    },
    /** Where the folder screen is, and what's typed there: "~/sources/api". */
    folder: () => step() === "Folder" ? folderOf(app) : screen(),
    /** What another screen asks for, and its field holds, e.g. "Name › api": without what's beside it. */
    field() {
      const [text] = /⚡ (.*?)(?: {2}|$)/.exec(app.screen()[1]!)!.slice(1)
      return `${step()} › ${/^(Which layout\?|A name for the session)$/.test(text!) ? "" : text}`.trimEnd()
    },
    /** The folder that the layout and the name are for. */
    source: () => detailsOf(app).Folder,
    rows: () => rowsOf(app),
    /** Assert that lines read exactly like this, apart from the space around them. */
    says(...lines: string[]) {
      const shown = screen().split("\n").map((line) => line.trim())
      for (const line of lines) assert.ok(shown.includes(line), `not shown: ${line}\n${screen()}`)
    },
    highlighted: () => markedIn(app),
    /** What Enter does. */
    enter: () => /↵ +(.*?)(?: {3}.*)?$/m.exec(screen())?.[1],
  }
  await waitFor("beta")
  return driver
}

const request = (presetId: string, sourceDir: string, baseName: string, created?: object) => ({
  kind: "adhoc", presetId, sourceDir, baseName, layoutChosen: true, heading: `Couldn't launch from ${sourceDir} with layout ${presetId}.`,
  ...(created && { created }),
})

const identity = (path: string) => {
  const { dev, ino, birthtimeMs } = lstatSync(path)
  return { dev, ino, birthtimeMs }
}

// ---- A layout first: Folder, Name ------------------------------------------------

test("a layout opens the folder screen at its base directory; going into a folder doesn't accept it", async (t) => {
  const { base, context } = scratch(t)
  mkdirSync(base("child $(touch pwned)/inner"), { recursive: true })
  mkdirSync(base("another"))
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  assert.equal(ui.folder(), "~/sources/")
  assert.equal(ui.highlighted(), "another")
  assert.equal(ui.enter(), "Start in ~/sources/another with dev")
  await ui.press("down", "right")
  assert.equal(ui.folder(), "~/sources/child $(touch pwned)/")
  assert.deepEqual(ui.launches, [])
  await ui.press("left", "enter")
  assert.equal(ui.field(), "Name › child $(touch pwned)")
  assert.equal(ui.source(), "~/sources/child $(touch pwned)")
  ui.app.type(" edited ")
  await ui.press("enter")
  assert.deepEqual(ui.launches, [request("dev", base("child $(touch pwned)"), "child $(touch pwned) edited ")])
  assert.deepEqual(ui.steps, [["layout", "folder", "name"]])
  assert.equal(ui.field(), "Name › child $(touch pwned) edited", "a refused launch returns to the field")
})

test("the same text can take api or create ap", async (t) => {
  const { base, context } = scratch(t)
  mkdirSync(base("api"))
  for (const [keys, name, left] of [[["enter"], "api", ["api"]], [["alt+n"], "ap", ["ap", "api"]]] as const) {
    const ui = await launcher(context)
    await ui.choosePreset("dev")
    await ui.retype("ap")
    assert.equal(ui.highlighted(), "api")
    assert.match(ui.screen(), /Create ~\/sources\/ap +⌥ N/)
    assert.deepEqual(readdirSync(base()), ["api"])
    await ui.press(...keys)
    assert.equal(ui.field(), `Name › ${name}`)
    assert.deepEqual(readdirSync(base()).sort(), left)
    assert.deepEqual(ui.launches, [])
  }
})

test("a launch from a created directory carries that directory's identity, on every attempt", async (t) => {
  const { home, base, context } = scratch(t)
  symlinkSync(home(), base("alias"))
  mkdirSync(base("existing"))
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  await ui.retype("alias/parent")
  await ui.press("enter")
  assert.equal(ui.source(), "~/parent")
  await ui.press("escape")
  await ui.retype("~/parent/nested")
  await ui.press("enter")
  assert.equal(ui.field(), "Name › nested")
  const made = identity(home("parent/nested"))
  rmdirSync(home("parent/nested"))
  mkdirSync(home("parent/nested")) // a replacement: the launch must be able to tell
  await ui.press("enter", "enter")
  const expected = request("dev", home("parent/nested"), "nested", made)
  assert.deepEqual(ui.launches, [expected, expected])

  // The parent was created too; the other directory wasn't.
  ui.launches.length = 0
  await ui.press("escape")
  assert.deepEqual([ui.folder(), ui.highlighted()], ["~/parent/nested", "nested"], "as it was left, and there now")
  await ui.retype("~/parent")
  await ui.press("enter", "enter", "escape")
  await ui.retype("~/sources/existing")
  await ui.press("enter", "enter")
  assert.deepEqual(ui.launches, [
    request("dev", home("parent"), "parent", identity(home("parent"))), request("dev", base("existing"), "existing")])
})

test("a folder that can't be used is explained, and Back returns to the same text", async (t) => {
  const { home, context } = scratch(t)
  mkdirSync(home("gone"))
  mkdirSync(home("place/new"), { recursive: true })
  const ui = await launcher(context)
  await ui.choosePreset("plain")
  // Neither Up nor Alt-N closes the explanation or gets into the text.
  for (const [text, change, reason, ...back] of [
    ["gone", () => rmdirSync(home("gone")), `Directory not found: ${home("gone")}`, "enter"],
    ["place/other", () => rmSync(home("place"), { recursive: true }), `No such file or directory: ${home("place")}/`, "up", "alt+n", "escape"],
  ] as const) {
    await ui.retype(text)
    change()
    await ui.press("enter")
    ui.says(`!  ${reason}`, "↵ esc b back | ⌃ C cancel")
    await ui.press(...back)
    assert.equal(ui.folder(), `~/${text}`)
  }
  assert.equal(existsSync(home("place")), false)
  assert.deepEqual(ui.launches, [])
})

test("creating stops if the name was taken or the parent changed since it was shown", async (t) => {
  const { home, base, context } = scratch(t)
  const cases: [name: string, change: (parent: string, alias: string) => void, says: string][] = [
    ["claimed", (parent) => writeFileSync(join(parent, "new"), "theirs"), "File already exists: "],
    ["vanished", (parent) => renameSync(parent, `${parent}-moved`), "No such file or directory: "],
    ["replaced", (parent) => (renameSync(parent, `${parent}-moved`), mkdirSync(parent)), "Parent directory changed; review the path"],
    ["retargeted", (parent, alias) => (mkdirSync(`${parent}-moved`), unlinkSync(alias), symlinkSync(`${parent}-moved`, alias)),
      "Parent directory changed; review the path"],
  ]
  for (const [name, change, says] of cases) {
    const parent = base(name)
    const alias = home(name)
    mkdirSync(parent)
    symlinkSync(parent, alias)
    const ui = await launcher(context)
    await ui.choosePreset("dev")
    await ui.retype(`~/${name}/new`)
    assert.equal(ui.highlighted(), `Create ~/${name}/new`)
    change(parent, alias)
    await ui.press("enter")
    assert.ok(ui.screen().includes(says), ui.screen())
    await ui.press("b")
    assert.equal(ui.folder(), `~/${name}/new`)
    if (name === "claimed") {
      assert.match(ui.screen(), /new is already here/, "it was looked up again")
      assert.equal(readFileSync(join(parent, "new"), "utf8"), "theirs")
    } else {
      assert.equal(existsSync(join(parent, "new")), false)
      assert.equal(existsSync(join(`${parent}-moved`, "new")), false)
    }
  }
})

test("Back keeps the folder, the text, the highlight and the name for the same layout; another one starts over", async (t) => {
  const { base, context } = scratch(t)
  for (const name of ["original", "originals", "deep/er"]) mkdirSync(base(name), { recursive: true })
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  await ui.retype("orig")
  await ui.press("down", "enter")
  ui.app.type(" revised")
  await ui.press("escape")
  assert.deepEqual([ui.folder(), ui.highlighted()], ["~/sources/orig", "originals"])
  await ui.press("escape")
  assert.match(ui.screen(), /⚡ dev/)
  await ui.press("enter")
  assert.deepEqual([ui.folder(), ui.highlighted()], ["~/sources/orig", "originals"])
  await ui.press("enter")
  assert.equal(ui.field(), "Name › originals revised")
  await ui.press("escape", "left", "right", "escape", "enter")
  assert.deepEqual([ui.folder(), ui.highlighted()], ["~/sources/deep/", "er"])
  await ui.press("escape")
  await ui.choosePreset("plain")
  assert.equal(ui.folder(), "~/")
  await ui.press("escape")
  await ui.choosePreset("dev")
  assert.equal(ui.folder(), "~/sources/")
})

test("another source resets the name", async (t) => {
  const { base, context } = scratch(t)
  for (const name of ["first", "second"]) mkdirSync(base(name))
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  await ui.press("enter")
  ui.app.type(" edited")
  await ui.press("escape", "down", "enter", "enter")
  assert.deepEqual(ui.launches, [request("dev", base("second"), "second")])
  // What's typed wins over what was highlighted before.
  await ui.press("escape", "escape", "enter", "up")
  assert.equal(ui.highlighted(), "first")
  await ui.retype("seco")
  await ui.press("enter", "enter")
  assert.deepEqual(ui.launches[1], request("dev", base("second"), "second"))
})

test("without its base directory a layout says so, and other folders can still be chosen for it", async (t) => {
  const { at, home, base, context, zoxideLists } = scratch(t)
  rmdirSync(base())
  for (const path of [home("other"), at("far/known"), at("far/typed")]) mkdirSync(path, { recursive: true })
  zoxideLists(at("far/known"))
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  assert.equal(ui.folder(), "~/sources/")
  assert.match(ui.screen(), /Directory not found:/)
  await ui.press("enter")
  ui.says(`!  Directory not found: ${base()}`)
  await ui.press("b")
  for (const [text, path] of [["~/oth", home("other")], [at("far/typed"), at("far/typed")], ["far/kn", at("far/known")]] as const) {
    await ui.retype(text)
    await until(() => ui.enter()?.includes(path.split("/").at(-1)!) ?? false, ui.screen)
    await ui.press("enter", "enter", "escape")
    assert.deepEqual(ui.launches.at(-1), request("dev", path, path.split("/").at(-1)!))
  }
  await ui.press("escape")
  await ui.choosePreset("plain")
  await ui.retype("test") // the test runner's cwd has one
  assert.equal(ui.highlighted(), "Create ~/test")
})

test("the name defaults to the canonical directory's name, literally, and to nothing for /", async (t) => {
  const { base, context } = scratch(t)
  mkdirSync(base("bad\nname"))
  symlinkSync(base("bad\nname"), base("alias"))
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  assert.match(ui.screen(), /bad\ufffdname/)
  await ui.retype("alias")
  await ui.press("enter")
  assert.equal(ui.source(), "~/sources/bad\ufffdname")
  await ui.press("enter")
  assert.equal(ui.launches[0]!.kind === "adhoc" && ui.launches[0]!.baseName, "bad\nname", "for the launch to refuse")
  assert.equal(ui.launches[0]!.kind === "adhoc" && ui.launches[0]!.sourceDir, base("bad\nname"))
  assert.match(ui.launches[0]!.heading, /bad\\nname' with layout dev\.$/)
  await ui.press("escape")
  await ui.retype("/tmp/..")
  await ui.press("enter")
  assert.equal(ui.field(), "Name ›")
  await ui.press("alt+z", "enter") // Alt-Z isn't a "z"; an empty name is the launch's to refuse
  assert.deepEqual(ui.launches[1], request("dev", "/", ""))
})

test("Alt-G on a layout's folder screen starts a clone with that layout, and Back returns to it as it was; ⌥ F's doesn't offer it", async (t) => {
  const { context } = scratch(t)
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  await ui.retype("unfinished")
  await ui.press("alt+g")
  assert.deepEqual(ui.clones, ["dev"])
  assert.equal(ui.folder(), "~/sources/unfinished")
  await ui.press("escape")
  await ui.press("alt+f")
  assert.doesNotMatch(ui.screen(), /⌥ G/)
  await ui.press("alt+g")
  assert.equal(ui.clones.length, 1)
  assert.equal(ui.folder(), "~/")
})

// ---- The folder first: Folder, Layout, Name ----------------------------------------

test("a folder that zoxide knows, a layout and a name make a launch; the source is canonical", async (t) => {
  const { at, home, context, zoxideLists } = scratch(t)
  mkdirSync(at("far/work"), { recursive: true })
  symlinkSync(at("far/work"), at("far/jump $(touch pwned)"))
  zoxideLists(at("far/jump $(touch pwned)"), "relative/ignored")
  const ui = await launcher(context)
  await ui.press("alt+f")
  assert.equal(ui.folder(), "~/")
  ui.app.type("far/wo")
  await ui.waitFor("of")
  await until(() => ui.highlighted() === at("far/work"), ui.screen)
  await ui.press("enter")
  assert.equal(ui.field(), "Layout ›")
  assert.equal(ui.source(), at("far/work"))
  assert.deepEqual(ui.rows(), ["dev | 1 tab, 1 pane", "plain | 1 tab, 1 pane"])
  await ui.press("down", "enter")
  assert.equal(ui.field(), "Name › work")
  await ui.press("enter")
  assert.deepEqual(ui.launches, [request("plain", at("far/work"), "work")])
  assert.deepEqual(ui.steps, [["folder", "layout", "name"]])
  assert.equal(existsSync(home("far")), false)
})

test("⌥ F starts in the base directory of the layout with the ID code, or else at home", async (t) => {
  const { home, base, context } = scratch(t)
  mkdirSync(home("wrong"))
  const { presets } = context.definitions
  for (const [code, folder] of [[undefined, "~/"], [{ base_dir: base(), tabs: TABS }, "~/sources/"], [{ tabs: TABS }, "~/"]] as const) {
    context.definitions.presets = { ...presets, Code: { base_dir: home("wrong"), tabs: TABS }, ...(code && { code }) }
    const ui = await launcher(context)
    await ui.press("alt+f")
    assert.equal(ui.folder(), folder)
    await ui.press("ctrl+c")
    await ui.run
  }
})

test("⌥ F opens the folders from anywhere in home's filter, which Esc goes back to; in the draft's fields it goes a word on", async (t) => {
  const { context } = scratch(t)
  const ui = await launcher(context)
  const bar = () => ui.app.screen()[1]!
  await ui.retype("web api")
  await ui.press("alt+b", "alt+f")
  assert.equal(ui.folder(), "~/")
  await ui.press("escape", "x")
  assert.match(bar(), /⚡ web xapi /, "the filter and the cursor are as they were")

  await ui.press("alt+f")
  await ui.retype("web api")
  await ui.press("ctrl+a", "alt+f", "x")
  assert.match(bar(), /⚡ ~\/webx api /)
  await ui.press("ctrl+u", "ctrl+k", "enter", "enter")
  await ui.retype("web api")
  await ui.press("ctrl+a", "alt+f", "x")
  assert.equal(ui.field(), "Name › webx api")
})

test("presets are sorted by display name, and the literal ID is launched", async (t) => {
  const { home, base, context } = scratch(t)
  rmdirSync(base()) // the source is chosen, so dev's missing base directory is no concern
  context.definitions.presets = {
    dev: { label: "editor", base_dir: base(), tabs: TABS }, B: { tabs: TABS }, "a\tb": { tabs: TABS },
  }
  const ui = await launcher(context)
  await ui.press("alt+f", "enter") // home is empty, so it's home itself
  assert.deepEqual(ui.rows(), ["a b | 1 tab, 1 pane", "B | 1 tab, 1 pane", "editor | dev · 1 tab, 1 pane"])
  await ui.press("up", "enter", "enter")
  assert.deepEqual(ui.launches, [request("dev", home(), "home")])
  await ui.press("escape", "down", "enter", "enter")
  assert.deepEqual(ui.launches[1], request("a\tb", home(), "home"))
})

test("the layouts keep their order, whichever was chosen most, unlike on home", async (t) => {
  const { at, context } = scratch(t)
  context.definitions.presets = { "my-one": { tabs: TABS }, "my-two": { tabs: TABS } }
  writeFileSync(at("state/uses"), `${HOST}\n${Math.floor(Date.now() / 1000)}\tsession:ended\t{"preset_id":"my-two"}\n`)
  const ui = await launcher(context)
  const layouts = () => ui.rows().map((row) => /my-\w+/.exec(row)?.[0]).filter((name) => name !== undefined)
  ui.app.type("my")
  assert.deepEqual(layouts(), ["my-two", "my-one"])
  await ui.press("alt+f", "enter")
  assert.deepEqual([ui.field(), layouts()], ["Layout ›", ["my-one", "my-two"]])
  await ui.retype("my")
  assert.deepEqual(layouts(), ["my-one", "my-two"])
})

test("Back returns to the chosen layout and folder, and keeps the name of an unchanged source", async (t) => {
  const { home, context } = scratch(t)
  mkdirSync(home("second"))
  const ui = await launcher(context)
  await ui.press("alt+f")
  assert.equal(ui.highlighted(), "second")
  await ui.press("enter", "down", "enter")
  ui.app.type(" edited")
  await ui.press("escape")
  assert.equal(ui.highlighted(), "plain")
  await ui.press("escape")
  assert.equal(ui.highlighted(), "second")
  await ui.press("escape")
  assert.match(ui.screen(), /Everything/)
  await ui.press("alt+f", "enter", "enter", "enter") // the draft resumes from home, too
  assert.deepEqual(ui.launches, [request("plain", home("second"), "second edited")])

  // Choosing another folder resets the name, even if no layout was chosen for it.
  await ui.press("escape", "escape", "down", "enter")
  assert.equal(ui.source(), "~/sources")
  await ui.press("escape", "up", "enter", "enter")
  assert.equal(ui.field(), "Name › second")
})

test("a zoxide directory with a control character is shown safely and used literally", async (t) => {
  const { at, context, zoxideLists } = scratch(t)
  mkdirSync(at("far/tab\there"), { recursive: true })
  zoxideLists(at("far/tab\there"))
  const ui = await launcher(context)
  await ui.press("alt+f")
  ui.app.type("far/ta")
  await until(() => ui.highlighted() === at("far/tab\ufffdhere"), ui.screen)
  await ui.press("enter", "enter", "enter")
  assert.deepEqual(ui.launches.map((asked) => asked.kind === "adhoc" && asked.sourceDir), [at("far/tab\there")])
})

test("the folder screen is there while zoxide is slow; Enter goes on, and Esc stops zoxide", async (t) => {
  const { at, home, base, context, zoxide } = scratch(t)
  mkdirSync(home("second"))
  zoxide(`trap 'echo stopped >"${at("stopped")}"; exit 1' TERM
echo $$ >'${at("started")}'
n=0; while [ -e '${at("hold")}' ] && [ $((n += 1)) -le 3000 ]; do /bin/sleep 0.02; done
echo '${base()}'; echo '${home("second")}'`)
  const happens = (file: string) => until(() => existsSync(at(file)), () => file)
  writeFileSync(at("hold"), "")
  const ui = await launcher(context)
  const began = performance.now()
  await ui.press("alt+f")
  assert.equal(ui.folder(), "~/")
  ui.app.type("second")
  await ui.press("enter")
  assert.equal(ui.source(), "~/second")
  assert.equal(existsSync(at("stopped")), false)

  await ui.press("escape")
  await happens("started")
  await ui.press("escape")
  assert.match(ui.screen(), /Everything/)
  await happens("stopped")
  assert.ok(performance.now() - began < 1900, "not because it took too long, which is 2 s")
})

test("without presets, Alt-F only explains that a directory isn't enough", async (t) => {
  const { context, zoxide, at } = scratch(t)
  zoxide(`echo >'${at("asked")}'`)
  context.definitions.presets = {}
  const ui = await launcher(context)
  await ui.press("alt+f")
  ui.says("!  No layouts are defined. A folder alone cannot launch a session.", "↵ esc b back | ⌃ C cancel")
  await ui.press("escape")
  assert.match(ui.screen(), /⚡/)
  assert.equal(existsSync(at("asked")), false)
})

// ---- Going back by a click on a step ------------------------------------------------

test("a click on the layout's step goes back to home, where it was chosen, and the draft resumes", async (t) => {
  const { base, context } = scratch(t)
  mkdirSync(base("api"))
  const ui = await launcher(context)
  await ui.choosePreset("dev")
  await ui.retype("ap")
  await ui.click("Layout")
  await ui.waitFor("Choose a folder for dev")
  await ui.press("enter")
  assert.equal(ui.folder(), "~/sources/ap")
  // Also from the name, and from what comes after that.
  await ui.press("enter")
  await ui.click("Layout")
  await ui.waitFor("Choose a folder for dev")
  ui.ends.push("layout")
  await ui.press("enter", "enter", "enter")
  await ui.waitFor("Choose a folder for dev")
  assert.deepEqual(ui.launches, [request("dev", base("api"), "api")])
})

test("a click on a step that's done goes back to it, past those between, as it was left", async (t) => {
  const { home, context } = scratch(t)
  mkdirSync(home("second"))
  const ui = await launcher(context)
  await ui.press("alt+f")
  await ui.retype("sec")
  await ui.press("enter", "down", "enter")
  ui.app.type(" mine")
  await ui.click("Folder")
  assert.deepEqual([ui.folder(), ui.highlighted()], ["~/sec", "second"])
  await ui.press("enter")
  assert.deepEqual([ui.field(), ui.highlighted()], ["Layout ›", "plain"])
  await ui.click("Folder")
  assert.equal(ui.folder(), "~/sec")
  await ui.press("enter", "enter")
  assert.equal(ui.field(), "Name › second mine")
  await ui.click("Layout")
  assert.deepEqual([ui.field(), ui.highlighted()], ["Layout ›", "plain"])

  // The worktree and branch screens end the launch with the step that was clicked.
  for (const [end, there] of [["layout", "Layout ›"], ["name", "Name › second mine"]] as const) {
    ui.ends.push(end)
    if (ui.field().startsWith("Layout")) await ui.press("enter")
    await ui.press("enter")
    assert.equal(ui.field(), there)
  }
  ui.ends.push("folder")
  await ui.press("enter")
  assert.equal(ui.folder(), "~/sec")
  await ui.press("escape")
  assert.match(ui.screen(), /Everything/)
  assert.deepEqual(ui.launches, Array(3).fill(request("plain", home("second"), "second mine")))
})

// ---- Ctrl-C -----------------------------------------------------------------------

test("Ctrl-C cancels the launcher from every screen, launches nothing, and leaves a created directory in place", async (t) => {
  const { base, context, calls, at } = scratch(t)
  const reach: Record<string, (ui: Awaited<ReturnType<typeof launcher>>) => Promise<void>> = {
    "● +Folder": async (ui) => {
      await ui.choosePreset("dev")
      await ui.retype("kept")
      await ui.press("enter", "escape")
    },
    "Directory not found": async (ui) => {
      await ui.choosePreset("dev")
      await ui.retype("kept")
      renameSync(base("kept"), base("moved"))
      await ui.press("enter")
      renameSync(base("moved"), base("kept"))
    },
    "A name for the session": async (ui) => {
      await ui.choosePreset("dev")
      await ui.press("enter", "ctrl+u")
    },
    "Which layout\\?": async (ui) => {
      await ui.press("alt+f", "enter")
    },
  }
  for (const [shows, go] of Object.entries(reach)) {
    writeFileSync(at("calls"), "")
    const ui = await launcher(context)
    await go(ui)
    assert.match(ui.screen(), new RegExp(shows))
    await ui.press("ctrl+c")
    assert.equal(await ui.run, 0)
    assert.deepEqual(ui.launches, [])
    assert.deepEqual(calls(), ["api call session.list", `focus -s ${HOST} block:work`])
  }
  assert.deepEqual(readdirSync(base()), ["kept"])
  assert.deepEqual(readdirSync(at("state")), ["uses"])
})

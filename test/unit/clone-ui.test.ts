// Clone repo's draft in the launcher, an occupied destination, and a clone that fails or is cancelled.
// Covers B23 (the steps and Back, as docs/briefs/columns/6-clone-form.md has them), B24 and B25 as the screens use them, B26 and B27
// (what is asked to launch), B28 (the announcement, a failure, Ctrl-C), B29 (Ctrl-C during the refresh) and B33 (what stays on
// disk). What follows a finished clone is in clone-ui-branches.test.ts. The form's own cases are in clone-form.test.ts, the folder
// screen's in folders-ui.test.ts, the repository's side in clone-repository.test.ts and git-origin-refresh.test.ts.
import assert from "node:assert/strict"
import fs, {
  chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync,
} from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { basename, dirname, join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { isRunning, waitFor as until } from "../support/git-fixture.ts"
import { clickRail, detailsOf, enterOf, railOf } from "../support/screen.ts"
import {
  ID, SSH, HTTPS, CLONING, FETCHING, EXISTS, FORM, FOLDER, BRANCHES, TABS, PRESETS, fixture, request,
} from "../support/clone-screens.ts"

// ---- The draft --------------------------------------------------------------------

test("Back returns to the form and the folder as they were left; another repository starts over with the folder only", async (t) => {
  const { scratch, code, origin, open } = fixture(t)
  mkdirSync(join(scratch.home, "work"))
  const { app, form, folder, highlighted, legend, press, enter, cancelled, assertNothingLaunched } = await open()
  await press("alt+g", FORM)
  const LAYOUTS = ["Layout | 1 tab, 1 pane", "dev | plain | Workspace"]
  assert.deepEqual(form(), ["Repository", "▎github.com/owner/repo", ...LAYOUTS, "Session name", "the repository's"])
  app.type(HTTPS)
  app.press("tab")
  app.type("plain")
  app.press("tab")
  await enter("  My review ", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/code/", "Clone into ~/code/widget"])
  assert.deepEqual(railOf(app).slice(0, 9),
    ["New clone", "✓ Repository", ID, "✓ Layout", "plain", "✓ Name", "My review", "● Folder", "○ Worktree"])
  assert.match(legend()!, /Clone into ~\/code\/widget as My review with plain /)
  app.type("~/work/other")
  assert.equal(highlighted(), "Clone into ~/work/other")

  await press("escape", FORM)
  assert.deepEqual(form().slice(1), ["github.com/acme/widget.git", ...LAYOUTS, "Session name | ✓ free", "▎My review"])
  await enter("Another", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/work/other", "Clone into ~/work/other"])
  assert.match(legend()!, / as Another with plain /)

  await press("escape", FORM)
  app.press("tab")
  await enter(SSH, FOLDER) // the same repository
  assert.deepEqual([folder(), highlighted()], ["~/work/other", "Clone into ~/work/other"])

  await press("escape", FORM)
  await enter("acme/gadget", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/code/", "Clone into ~/code/gadget"])
  assert.match(legend()!, / as Another with plain /, "the name was the user's own, and the layout isn't the repository's")

  await press("escape", FORM)
  await press("escape", "running  session:other")
  await press("alt+g", FORM) // starts over
  assert.deepEqual([form()[1], form()[5]], ["▎github.com/owner/repo", "the repository's"])
  await cancelled()
  assert.deepEqual([origin.contacts(), readdirSync(code), readdirSync(join(scratch.home, "work"))], [[], [], []])
  assertNothingLaunched()
})

test("the layout that was chosen before on home is the form's, and stays", async (t) => {
  const { scratch, open } = fixture(t)
  const { app, waitFor, press, enter, cancelled } = await open({ presets: { ...PRESETS, dev: { base_dir: scratch.home, tabs: TABS } } })
  app.type("dev")
  await waitFor("Choose a folder for dev")
  await press("enter", FOLDER)
  await press("alt+g", FORM)
  assert.equal(detailsOf(app).Layout, "dev  1 tab, 1 pane")
  await enter(ID, FOLDER)
  assert.equal(enterOf(app), "Clone into ~/code/widget with dev")
  await press("escape", FORM)
  await press("escape", "New session")
  await cancelled()
})

test("a click on a step that's done goes back to it, or to its field, from the folders and from the branches", async (t) => {
  const { publish, open } = fixture(t)
  publish("topic")
  const { app, form, waitFor, press, folder, highlighted, toFolder, cancelled } = await open()
  await toFolder()
  clickRail(app, "Name")
  await waitFor(FORM)
  app.type("-2")
  assert.equal(form()[5], "▎widget-2")
  await press("enter", FOLDER)
  clickRail(app, "acme/widget")
  await waitFor(FORM)
  assert.equal(form()[1], "▎github.com/acme/widget")
  await press("enter", FOLDER)
  app.type("again")
  await press("enter", BRANCHES)
  clickRail(app, "Layout")
  await waitFor(FORM)
  assert.equal(form()[3], "▎dev | plain | Workspace")
  app.press("right")
  await press("enter", FOLDER)
  assert.deepEqual([folder(), highlighted(), enterOf(app)], ["~/code/again", "again", "Use the one in ~/code/again as widget-2 with dev"])
  await press("enter", EXISTS)
  await cancelled()
})

test("a click on the folder's step in the branch list goes back to it", async (t) => {
  const { publish, open } = fixture(t)
  publish("topic")
  const { app, waitFor, press, highlighted, toFolder, cancelled } = await open()
  await toFolder()
  await press("enter", BRANCHES)
  clickRail(app, "~/code/widget")
  await waitFor(FOLDER)
  assert.equal(highlighted(), "widget")
  await cancelled()
})

test("without a rail, the top line has what's decided so far, and the session's name only if it isn't the repository's", async (t) => {
  const { open } = fixture(t)
  const { app, press, toFolder, waitFor, cancelled } = await open()
  await toFolder()
  app.resize(100, 40)
  const top = () => app.screen()[1]!.trim().split(/ {3,}/).at(-1)
  assert.equal(top(), "acme/widget › Workspace › Folder")
  await press("escape", FORM)
  assert.equal(app.screen()[1]!.trim(), "SE/SESSION/IST", "the form says it all itself")
  app.press("up")
  app.type("-2")
  await press("enter", "› Folder")
  assert.equal(top(), "acme/widget › Workspace › widget-2 › Folder")
  const at = app.find("widget-2 ›")!
  app.click(at.x, at.y)
  await waitFor(FORM)
  assert.match(app.screen().find((line) => line.includes("▎"))!, /▎ widget-2/)
  await cancelled()
})

// ---- An occupied destination ----------------------------------------------------------

test("a destination that's something else is explained and left alone, and another one can be named", async (t) => {
  const { scratch, code, destination, origin, open } = fixture(t)
  scratch.git("init", "-q", "--bare", destination)
  scratch.git("-C", destination, "remote", "add", "origin", "git@github.com:others/widget.git")
  const config = readFileSync(join(destination, "config"))
  const { app, folder, highlighted, flat, screen, press, enter, toFolder, cancelled, assertNothingLaunched } = await open()
  await toFolder()
  assert.equal(highlighted(), "widget")
  assert.match(screen(), /widget +already there/)
  await press("enter", "↵ esc b back")
  assert.ok(flat().includes(
    "Requested acme/widget, but the destination origin identifies others/widget. Choose another destination."), flat())
  await press("enter", FOLDER)
  assert.equal(highlighted(), "widget")
  app.type("other")
  assert.equal(highlighted(), "Clone into ~/code/other")
  await press("escape", FORM)
  writeFileSync(join(code, "gadget"), "")
  await enter("acme/gadget", FOLDER)
  await press("enter", `Destination is occupied and is not a repository directory: ${join(code, "gadget")}`)
  await press("escape", FOLDER)
  assert.equal(folder(), "~/code/")
  await cancelled()
  assert.deepEqual(readFileSync(join(destination, "config")), config)
  assert.deepEqual([origin.contacts(), readdirSync(code).sort()], [[], ["gadget", "widget"]])
  assertNothingLaunched()
})

test("a repository that's already there is launched in only by choice: in its own directory, under the plain name", async (t) => {
  const { scratch, destination, origin, open, checkouts } = fixture(t)
  const bare = scratch.clonedContainer("home/code/widget", HTTPS)
  scratch.addCheckout(bare, "elsewhere", "topic", { start: "main" })
  const [config, contacts, registered] = [readFileSync(join(bare, "config")), origin.contacts(), checkouts()]
  const { app, screen, folder, highlighted, legend, launches, press, toFolder, cancelled } = await open({ launch: "back" })
  await toFolder(SSH)
  assert.equal(enterOf(app), "Use the one in ~/code/widget with Workspace")
  await press("enter", EXISTS)
  assert.match(screen(), new RegExp(`^${EXISTS}\n\n${destination}$`, "m"))
  assert.match(screen(), /^↵ Use this folder \| Go back$/m)
  assert.equal(legend(), "← → choose | esc back | ⌃ C cancel")
  await press("escape", FOLDER)
  await press("enter", EXISTS)
  app.press("down")
  assert.match(screen(), /^Use this folder \| ↵ Go back$/m)
  await press("enter", FOLDER)
  assert.equal(highlighted(), "widget")
  assert.deepEqual(launches, [])

  app.type("wid")
  await press("enter", EXISTS)
  await press("enter", FOLDER) // the launch was refused, and the user went back
  assert.deepEqual(launches, [{ ...request(destination, "widget"), repository: ID }])
  assert.deepEqual([folder(), highlighted()], ["~/code/wid", "widget"])
  app.press("ctrl+u")
  app.input("\x1b[200~~/code//widget/\x1b[201~")
  await press("enter", EXISTS)
  assert.match(screen(), new RegExp(`^${destination}$`, "m"))
  await press("escape", FOLDER)
  assert.equal(folder(), "~/code/widget/")
  await cancelled()
  assert.deepEqual([origin.contacts(), checkouts()], [contacts, registered], "no refresh, no new checkout")
  assert.deepEqual(readFileSync(join(bare, "config")), config)
})

// ---- A clone that fails or is cancelled -----------------------------------------------------

test("a failed clone says why and where to look, leaves nothing, and ends the launcher", async (t) => {
  const { code, origin, open } = fixture(t)
  origin.mode("fail")
  const { app, flat, legend, press, toFolder, ended, assertNothingLaunched } = await open()
  await toFolder()
  await press("enter", `Couldn't clone ${SSH}.`)
  assert.equal(legend(), "↵ esc dismiss")
  assert.match(flat(), new RegExp(`Couldn't clone ${SSH}\\. Couldn't clone acme/widget from github\\.com: .*` +
    "fixture authentication refused.* For access or host verification errors, check your GitHub SSH setup outside the launcher\\."))
  assert.deepEqual(readdirSync(code), [])
  app.press("escape")
  await ended(1)
  assertNothingLaunched()
})

test("only Ctrl-C cancels a clone; the launcher closes once the transport and the unfinished clone are gone", async (t) => {
  const { code, origin, open } = fixture(t)
  mkdirSync(join(code, ".rex-clone-other")) // another launcher's
  origin.mode("hold")
  const { app, flat, toFolder, cancelled, assertNothingLaunched } = await open()
  await toFolder()
  app.press("enter")
  const transport = await until("a held transport", () => origin.held())
  assert.ok(flat().includes(CLONING), "it's announced at once")
  assert.equal(readdirSync(code).length, 2)
  app.press("escape")
  app.press("enter")
  await sleep(20)
  assert.ok(flat().includes(CLONING), flat())
  assert.ok(isRunning(transport))
  await cancelled()
  assert.equal(isRunning(transport), false)
  assert.deepEqual(readdirSync(code), [".rex-clone-other"])
  assertNothingLaunched()
})

test("Ctrl-C during the refresh stops Git and keeps the finished clone", async (t) => {
  const { destination, checkouts, open, holdRefresh } = fixture(t)
  const refresh = holdRefresh()
  const { app, toFolder, waitFor, cancelled, assertNothingLaunched } = await open()
  await toFolder()
  app.press("enter")
  const fetching = await refresh.reached()
  const asked = Date.now()
  await waitFor(FETCHING)
  await cancelled()
  assert.ok(Date.now() - asked < 10_000, "Ctrl-C stopped it, not the time limit for origin")
  assert.equal(isRunning(fetching), false)
  assert.deepEqual(checkouts(), [join(destination, ".bare")])
  assertNothingLaunched()

  const later = await open()
  await later.toFolder()
  await later.press("enter", EXISTS)
  await later.cancelled()
})

test("a temporary clone that can't be removed is named, whether the clone was cancelled or finished", async (t) => {
  const { scratch, code, destination, origin, open } = fixture(t)
  /** Put something in the held clone's staging directory that the launcher can't remove. */
  const spoil = (existing: string[]) => {
    const [name] = readdirSync(code).filter((entry) => !existing.includes(entry))
    const stuck = join(code, name!, "stuck")
    mkdirSync(stuck)
    writeFileSync(join(stuck, "file"), "")
    chmodSync(stuck, 0o500)
    scratch.beforeRemoval(() => chmodSync(stuck, 0o700))
    return dirname(stuck)
  }
  const LEFT = "Couldn't remove the temporary clone."
  origin.mode("hold")
  const cancelled = await open()
  await cancelled.toFolder()
  await cancelled.press("enter", CLONING)
  await until("a held transport", () => origin.held())
  const first = spoil([])
  await cancelled.press("ctrl+c", LEFT)
  assert.ok(cancelled.flat().includes("The clone was cancelled."), cancelled.flat())
  assert.ok(cancelled.flat().includes(first), cancelled.flat())
  assert.doesNotMatch(cancelled.flat(), /Couldn't clone/)
  cancelled.app.press("escape")
  await cancelled.ended(1)
  assert.equal(existsSync(destination), false)

  rmSync(scratch.path("transport-held"))
  const finished = await open()
  await finished.toFolder()
  await finished.press("enter", CLONING)
  await until("a held transport", () => origin.held())
  const second = spoil([basename(first)])
  origin.mode("serve")
  await finished.waitFor(LEFT)
  assert.ok(finished.flat().includes(`Cloned to ${destination}.`), finished.flat())
  assert.ok(finished.flat().includes(second), finished.flat())
  assert.doesNotMatch(finished.flat(), /Couldn't clone/)
  finished.app.press("escape")
  await finished.ended(1)
  assert.ok(statSync(join(destination, ".bare")).isDirectory())
  finished.assertNothingLaunched()
})

test("what isn't the clone's new temporary directory when it's first opened is left alone, and named", async (t) => {
  const { scratch, code, origin, open } = fixture(t)
  const moved = scratch.path("moved")
  const make = fs.mkdtempSync
  let stage = ""
  const mocked = t.mock.method(fs, "mkdtempSync", (prefix: string) => {
    const made = make(prefix)
    if (basename(prefix) === ".rex-clone-") {   // another directory takes its name before it's opened by that name
      stage = join(code, basename(made))
      renameSync(stage, moved)
      mkdirSync(join(stage, "container"), { recursive: true, mode: 0o700 })
      writeFileSync(join(stage, "container/work"), "keep")
    }
    return made
  })
  syncBuiltinESMExports()   // for the module's named import
  t.after(() => {
    mocked.mock.restore()
    syncBuiltinESMExports()
  })
  const { app, flat, toFolder, press, ended, assertNothingLaunched } = await open()
  await toFolder()
  await press("enter", `Couldn't clone ${SSH}.`)
  assert.ok(flat().includes(`Couldn't verify the new temporary directory. It isn't empty. It was left at ${stage}`), flat())
  assert.deepEqual(readdirSync(code), [basename(stage)])
  assert.deepEqual(readdirSync(stage, { recursive: true }).sort(), ["container", "container/work"])
  assert.equal(readFileSync(join(stage, "container/work"), "utf8"), "keep")
  assert.deepEqual(readdirSync(moved), [])
  assert.deepEqual(origin.contacts(), [])
  app.press("escape")
  await ended(1)
  assertNothingLaunched()
})

// ---- Literal text -----------------------------------------------------------------------------

test("a home with controls and shell syntax in its path is drawn as text, and used exactly", async (t) => {
  const { scratch, open } = fixture(t)
  const home = scratch.path("a\tb\x1b[31m $(touch pwned)")
  const source = join(home, "code/widget")
  const clean = (screen: string) => assert.doesNotMatch(screen, /[\x00-\x09\x0b-\x1f\x7f-\x9f]/)
  const { app, screen, flat, press, toFolder, waitFor, launches, cancelled } = await open({ home, launch: "back" })
  await toFolder()
  clean(screen())
  app.press("enter")
  await until("the launch", () => launches.length > 0)
  await waitFor(FOLDER)
  const shown = `'${scratch.path("a\\tb\\x1b[31m $(touch pwned)")}/code/widget'`
  const { destination, ...launch } = launches[0]!
  assert.deepEqual(launch, { ...request(source, "widget"), heading: `Couldn't launch from ${shown} with layout code.` })
  assert.ok(destination?.kind === "checkout" && destination.snapshot.path === join(source, "main"))
  await press("enter", EXISTS)
  assert.ok(flat().includes(` ${shown} `), flat())
  clean(screen())
  await cancelled()
  assert.equal(existsSync(scratch.path("pwned")), false)
})

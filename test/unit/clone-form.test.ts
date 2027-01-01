// Clone repo's form (src/ui/clone-form.ts), on its own: what to clone, the layout and the session's name on one screen. What
// Enter on it leads to is in clone-ui.test.ts. A stand-in for what the controller offers.
// Covers B23 (which layout it starts with), B24 (the forms of an address, and that anything else is explained), B25 (the
// name is checked before the clone), A48, A49 and A59 (size and mouse) for this screen, and
// docs/briefs/columns/6-clone-form.md.
import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import type { Preset } from "../../src/types.ts"
import { createCloneForm } from "../../src/ui/clone-form.ts"
import type { CloneRequest } from "../../src/ui/clone-form.ts"
import { clickRail, detailsOf, enterOf, formOf, railOf } from "../support/screen.ts"

const PRESETS: Record<string, Preset> = {
  code: { label: "Coding", tabs: [{ label: "edit", layout: { split: "columns", first: {}, second: {} } }, { layout: {} }] },
  base: { tabs: [{ layout: {} }] },
  docs: { tabs: [{ layout: {} }] },
}
const SIZE = { columns: 130, rows: 40 }
const HOME = "/Users/sst-nobody" // doesn't exist; below macOS's /home, an automounter takes 17 ms to say so

function open({ presets = PRESETS, presetId, labels = [] as string[], size = SIZE }:
  { presets?: Record<string, Preset>; presetId?: string; labels?: string[]; size?: typeof SIZE } = {}) {
  const results: (CloneRequest | undefined)[] = []
  const api = {
    context: { home: HOME, env: process.env, definitions: { version: 1, projects: {}, presets } },
    snapshot: { running: [], associations: {}, labels }, redraw: () => app.frame.redraw(),
  } as unknown as AppApi
  const form = createCloneForm(api, presetId)
  form.open((result) => results.push(result))
  const missed: string[] = []
  const app = createTestApp({ view: form.view, mouse: true, ...size, keys: (key) => form.keys(key) || (missed.push(key.text), true) })
  const click = (text: string) => {
    const at = app.find(text)!
    app.click(at.x, at.y)
  }
  return {
    app, results, click, missed,
    /** The label of the field that takes the keys, and the layout that's chosen. */
    now: () => formOf(app)[formOf(app).findIndex((line) => line.startsWith("▎")) - 1]?.split(" | ")[0],
    chosen: () => chosenIn(app),
    press: (...keys: string[]) => keys.forEach((key) => app.press(key)),
    form: () => formOf(app), rail: () => railOf(app), enter: () => enterOf(app), details: () => detailsOf(app),
    screen: () => app.screen().map((line) => line.trimEnd()).join("\n"),
  }
}

/** The chosen layout: the bold text between the fields' labels. */
function chosenIn(app: ReturnType<typeof createTestApp>): string {
  const [from, to] = ["Layout", "Session name"].map((label) => app.screen().findIndex((line) => line.slice(31).startsWith(label)))
  const cells = Array.from({ length: to! - from! - 1 }, (_, y) =>
    Array.from({ length: app.find("Clone  ")!.x }, (_, x) => app.cell(x, from! + 1 + y)))
  return cells.flat().filter(({ bold }) => bold).map(({ text }) => text).join("").trim()
}

test("a repository is all it needs: the layout is chosen already, and the name is the repository's", () => {
  const ui = open()
  assert.match(ui.app.screen()[1]!, /⚡ Clone from GitHub$/)
  const LAYOUTS = ["Layout | 2 tabs, 3 panes", "base | Coding | docs"]
  assert.deepEqual(ui.form(), ["Repository", "▎github.com/owner/repo", ...LAYOUTS, "Session name", "the repository's"])
  assert.equal(ui.enter(), undefined)
  assert.deepEqual([ui.details().Clone, ui.details().Folder], ["—", "asked next"])
  ui.app.type("acme/widget")
  assert.deepEqual(ui.form(), ["Repository", "▎github.com/acme/widget", ...LAYOUTS, "Session name | ✓ free", "widget"])
  assert.equal(ui.enter(), "Choose where to clone widget")
  assert.deepEqual(ui.details(), {
    Clone: "github.com/acme/widget", Session: "widget", Folder: "~/code/widget  asked next", Layout: "Coding (code)  2 tabs, 3 panes",
    Worktree: "a branch, once it's cloned",
  })
  ui.app.press("enter")
  const address = { identity: "acme/widget", ssh: "git@github.com:acme/widget.git", destination: `${HOME}/code/widget` }
  assert.deepEqual(ui.results, [{ address, presetId: "code", baseName: "widget" }])
})

// ---- Repository -------------------------------------------------------------------

test("an address in any form loses its host, which the field shows itself, whether it's pasted or typed", () => {
  const forms = {
    "acme/widget": ["acme/widget", "https://github.com/acme/widget", "https://github.com:443/acme/widget", "HTTPS://GitHub.com/acme/widget",
      "ssh://git@github.com/acme/widget", "ssh://git@github.com:22/acme/widget", "git@github.com:acme/widget",
      "http://github.com/acme/widget", "github.com/acme/widget", "www.github.com/acme/widget", "https://www.github.com/acme/widget"],
    "acme/widget.git": ["acme/widget.git", "https://github.com/acme/widget.git", "git@github.com:acme/widget.git"],
    "acme/widget/": ["https://github.com/acme/widget/"],
  }
  for (const [left, addresses] of Object.entries(forms)) for (const address of addresses) {
    const pasted = open()
    pasted.app.input(`\x1b[200~  ${address}\x1b[201~`)
    const typed = open()
    typed.app.type(address)
    for (const { app, form, results } of [pasted, typed]) {
      assert.equal(form()[1], `▎github.com/${left}`, address)
      app.press("enter")
      assert.equal(results[0]?.address.ssh, "git@github.com:acme/widget.git", address)
      assert.equal(results[0]?.baseName, "widget")
    }
  }
})

test("the cursor stays where the text is that's typed", () => {
  const { app, form } = open()
  app.type("widget")
  app.press("home")
  app.input("\x1b[200~https://github.com/acme/\x1b[201~")
  app.type("x-")
  assert.equal(form()[1], "▎github.com/acme/x-widget")
})

// ---- Going from field to field ----------------------------------------------------

test("Tab, the arrows and a click go from field to field, and each keeps what's in it", () => {
  const { app, form, now, press, click, rail } = open()
  const steps = (...keys: string[]) => keys.map((key) => (press(key), now()))
  assert.deepEqual(steps("tab", "tab", "tab"), ["Layout", "Session name", "Repository"])
  assert.deepEqual(steps("shift+tab", "shift+tab", "shift+tab"), ["Session name", "Layout", "Repository"])
  assert.deepEqual(steps("down", "down", "down"), ["Layout", "Session name", "Repository"])
  assert.deepEqual(steps("up", "up", "up"), ["Session name", "Layout", "Repository"])
  assert.deepEqual(rail(), ["New clone", "● Repository", "✓ Layout", "○ Name", "○ Folder", "○ Worktree"])
  app.type("acme/widget")
  click("Session name")
  assert.deepEqual([now(), rail()], ["Session name", ["New clone", "✓ Repository", "✓ Layout", "● Name", "○ Folder", "○ Worktree"]])
  app.type("-2")
  clickRail(app, "Repository")
  app.type("s")
  assert.deepEqual([form()[1], form()[5]], ["▎github.com/acme/widgets", "widget-2"])
  const box = app.find("docs")!
  app.click(box.x + 10, box.y)
  assert.equal(now(), "Layout")
  clickRail(app, "Name")
  assert.equal(now(), "Session name")
})

// ---- Layout -----------------------------------------------------------------------

test("← → and a click choose a layout, which the details show", () => {
  const { press, click, chosen, form, now, details, app } = open()
  assert.equal(chosen(), "Coding")
  press("tab", "right")
  assert.deepEqual([chosen(), form()[2], details().Layout], ["docs", "Layout | 1 tab, 1 pane", "docs  1 tab, 1 pane"])
  press("right")
  assert.equal(chosen(), "base", "on from the last to the first")
  press("left", "left")
  assert.equal(chosen(), "Coding")
  press("tab")
  click("base")
  assert.deepEqual([now(), chosen()], ["Layout", "base"])
  assert.equal(app.frame.cursor, null)
})

test("a layout's first letters choose it, by its name past an icon or by its ID", () => {
  const presets = {
    a: { ...PRESETS.docs!, label: "\u{f0493} Écrit" }, coffee: PRESETS.docs!, code: PRESETS.code!,
    notes: { ...PRESETS.docs!, label: "Our notes" },
  }
  const { app, press, chosen } = open({ presets })
  const type = (text: string) => (app.type(text), chosen())
  press("tab")
  assert.equal(type("c"), "Coding")
  assert.equal(type("of"), "coffee")
  assert.equal(type("o"), "Our notes", "no layout starts with cofo, so it's a new word")
  assert.equal(type("ur n"), "Our notes")
  assert.equal(type("é"), "\u{f0493} Écrit")
  assert.equal(type("z"), "\u{f0493} Écrit")
  press("left")
  assert.equal(type("CODE"), "Coding", "by its ID")
  press("left")
  assert.equal(type("c"), "Coding")
  press("tab", "tab", "tab")
  assert.equal(type("o"), "Our notes", "a new word after going to another field")
})

test("it starts with the layout that was chosen before, else with the one with the ID code, else with the first", () => {
  assert.equal(open({ presetId: "docs" }).chosen(), "docs")
  assert.equal(open({ presetId: "gone" }).chosen(), "Coding")
  const lookalikes = { '"code"': PRESETS.base!, Code: { ...PRESETS.base!, label: "Alpha" }, "code ": { ...PRESETS.base!, label: "Beta" } }
  assert.equal(open({ presets: { ...lookalikes, code: { ...PRESETS.base!, label: "Workspace" } } }).chosen(), "Workspace")
  assert.equal(open({ presets: lookalikes }).chosen(), '"code"')
})

// ---- Session name -------------------------------------------------------------------

test("the name follows the repository until it's edited, and again once it's emptied or the same", () => {
  const { app, form, press, results, details, enter } = open()
  const goTo = (label: string) => clickRail(app, label)
  app.type("acme/widget")
  goTo("Name")
  app.type("-2")
  goTo("Repository")
  app.type("s")
  assert.equal(form()[5], "widget-2")
  assert.deepEqual([details().Session, enter()], ["widget-2", "Choose where to clone widgets"])

  goTo("Name")
  press("ctrl+u")
  assert.deepEqual([form()[5], details().Session], ["▎widgets", "widgets"], "it says what the name will be")
  goTo("Repository")
  press("backspace")
  assert.equal(form()[5], "widget")

  goTo("Name")
  app.type("x")
  press("backspace")
  goTo("Repository")
  app.type("-kit")
  assert.equal(form()[5], "widget-kit")
  goTo("Name")
  app.type(" 2")
  press("home")
  app.type("  My ")
  press("enter")
  assert.equal(results[0]!.baseName, "My widget-kit 2")
})

test("a name that was typed stays, though a repository has it for a while and the cursor moves in it", () => {
  const { app, form, press } = open()
  app.type("acme/widget")
  press("up", "ctrl+u")
  app.type("demo")
  press("tab", "ctrl+u")
  app.type("acme/demo")
  press("up", "left", "tab")
  app.type("s")
  assert.deepEqual([form()[1], form()[5]], ["▎github.com/acme/demos", "demo"])
})

test("the name is checked as it is after a folder: a running session's is no problem, because a branch is added to it", () => {
  const { app, form, enter, press, now, details, results } = open({ labels: ["Straße"], size: { columns: 150, rows: 40 } })
  app.type("acme/widget")
  press("up")
  const retype = (text: string) => (press("ctrl+u"), app.type(text))
  retype(" STRASSE ")
  assert.equal(form()[4], "Session name | A running session has this name")
  app.resize(120, 40)
  assert.equal(form()[4], "A running session has this name", "in place of the label if there's no room beside it")
  assert.equal(enter(), "Choose where to clone widget")
  app.resize(200, 40)
  retype("   ")
  const reason = "Session base name must be 1 to 128 characters after trimming."
  assert.deepEqual([form()[4], details().why, enter()], [reason, reason, "Explain why this can't be a name"])
  press("up", "enter")
  assert.deepEqual([now(), results], [reason, []])
  retype("Mine")
  assert.deepEqual([form()[4], details().why], ["Session name | ✓ free", undefined])
  press("enter")
  assert.equal(results[0]!.baseName, "Mine")
})

// ---- Enter on what isn't right yet -------------------------------------------------

test("an address that isn't GitHub's says so over the field, and in full after Enter, which goes there", () => {
  const { app, form, press, now, details, enter, results } = open()
  const reason = "Enter a GitHub.com HTTPS or SSH clone address, or owner/repo."
  press("tab", "tab", "enter")
  assert.deepEqual([form()[0], now(), details().why], ["Repository | Which repository?", "Repository", reason])
  app.type("https://other.invalid/acme/widget")
  assert.deepEqual([form().slice(0, 2), details().why], [["Repository | Not a GitHub address", "▎https://other.invalid/acme/widget"], undefined])
  assert.deepEqual([form()[5], enter()], ["the repository's", undefined])
  press("tab", "enter")
  assert.deepEqual([now(), details().why, results], ["Repository", reason, []])
  press("ctrl+u")
  assert.equal(form()[0], "Repository")
  app.type("acme/widget")
  press("enter")
  assert.equal(results.length, 1)
})

test("without any layouts the form says so, and Enter goes no further", () => {
  const { app, form, press, now, results, rail, screen } = open({ presets: {} })
  assert.match(form().join(" "), /Layout No layouts are defined\. Clone from GitHub needs a layout to launch\. Session name/)
  app.type("acme/widget")
  press("enter")
  assert.deepEqual([now(), results], ["Layout", []])
  press("right", "left")
  app.type("c")
  assert.deepEqual(rail(), ["New clone", "✓ Repository", "● Layout", "✓ Name", "○ Folder", "○ Worktree"])
  assert.doesNotMatch(screen(), /choose/)
})

test("Esc leaves it, and Ctrl-C is left to the launcher; the footer has the keys of the field", () => {
  const { press, results, screen, missed } = open()
  assert.match(screen(), /tab next field {4}esc back$/m)
  press("tab")
  assert.match(screen(), /tab next field {4}← → choose {4}esc back$/m)
  press("ctrl+c", "escape")
  assert.deepEqual([missed, results], [["c"], [undefined]])
})

// ---- Sizes -------------------------------------------------------------------------

const MANY = Object.fromEntries(["code", ..."abcdefghijkl"].map((id) => [id, { label: `Layout ${id}`, tabs: [{ layout: {} }] }]))
/** The lines with the mark of the field that takes the keys. */
const marked = (screen: string) => screen.split("\n").filter((line) => line.includes("▎")).map((line) => line.replace(/^.*▎/, ""))

test("layouts take as many lines as they need, and each can be clicked", () => {
  const { app, form, press, chosen } = open({ presets: MANY })
  assert.deepEqual(form().slice(2, 8), ["Layout | 1 tab, 1 pane", "Layout a | Layout b | Layout c", "Layout code | Layout d | Layout e",
    "Layout f | Layout g | Layout h", "Layout i | Layout j | Layout k", "Layout l"])
  const at = app.find("Layout j")!
  app.click(at.x, at.y)
  assert.equal(chosen(), "Layout j")
  press("right", "right", "right")
  assert.equal(chosen(), "Layout a")
})

test("the wheel scrolls a form that doesn't fit, until a key or a click goes on", () => {
  const many = Object.fromEntries(Array.from({ length: 60 }, (_, at) => [`l${at}`, { label: `Layout ${at + 10}`, tabs: [{ layout: {} }] }]))
  const { app, screen, press, details } = open({ presets: many, size: { columns: 80, rows: 24 } })
  const wheel = (way: "up" | "down", times: number) => {
    for (; times > 0; times--) app.wheel(5, 12, way)
  }
  assert.match(screen(), /Repository/)
  wheel("down", 100)
  assert.match(screen(), /Layout 69[^]*Session name/)
  assert.doesNotMatch(screen(), /Repository/)
  assert.equal(app.frame.cursor, null, "the field with the cursor is out of sight")
  wheel("up", 3)
  const at = app.find("Layout 66")!
  app.click(at.x, at.y)
  assert.equal(details().Layout, "Layout 66 (l56)  1 tab, 1 pane")
  assert.match(app.screen()[at.y]!.slice(0, 40), /Layout 66/, "it stays where it was clicked")
  press("tab", "tab")
  assert.match(screen(), /▎ github\.com/)
  wheel("up", 100)
  assert.match(screen(), /Repository/)
})

test("at any size the field that takes the keys can be seen and used, with the chosen layout", () => {
  const sizes = [[170, 56], [150, 44], [96, 44], [80, 24], [76, 16], [75, 24], [50, 14], [40, 12], [20, 10]] as const
  for (const presets of [PRESETS, MANY]) for (const [columns, rows] of sizes) {
    const { app, press, screen, results } = open({ size: { columns, rows }, presets })
    const seen = (what: RegExp) => assert.match(marked(screen()).join("\n"), what, `${columns}×${rows}\n${screen()}`)
    app.type("a-long-owner-name/widget")
    seen(/widget$|widget /m)
    assert.ok(app.frame.cursor)
    for (const { label } of Object.values(presets).toSorted((a, b) => (a.label ?? "") < (b.label ?? "") ? -1 : 1)) {
      if (label === undefined) continue
      press("home")
      if (app.frame.cursor) press("tab")
      app.type(label)
      seen(new RegExp(` ${label}( |$)`, "m"))
    }
    press("tab")
    seen(/widget/)
    assert.ok(app.frame.cursor)
    press("enter")
    assert.equal(results.length, 1)
  }
})

test("what's cut over a field in a small pane can be read in the details", () => {
  const { app, press, screen } = open({ size: { columns: 20, rows: 10 }, labels: ["widget"] })
  /** The details from their top, scrolled through. */
  const read = () => {
    const page = () => screen().split("\n").slice(6, 9).map((line) => line.replace(/^ [↑↓].*/, ""))
    for (let presses = 0; presses < 30; presses++) press("shift+up")
    const lines: string[] = []
    for (let last = ""; page().join() !== last; press("shift+down")) {
      last = page().join()
      lines.push(page()[0]!)
    }
    return [...lines, ...page().slice(1)].join(" ").replace(/\s+/g, " ")
  }
  press("enter")
  assert.match(read(), / Enter a GitHub\.com HTTPS or SSH clone address, or owner\/repo\./)
  app.type("acme/widget")
  press("up")
  assert.match(screen(), /A running session…/)
  assert.match(read(), / A running session has this name /)
})

test("what's typed is drawn as text, whatever it is, and what can't be a name isn't taken", () => {
  const { app, form, screen, press, details, results, now } = open()
  app.input("\x1b[200~ac\u202eme/widget\x07\x1b[201~")
  assert.equal(form()[1], "▎github.com/ac\ufffdme/widget\ufffd")
  press("ctrl+u")
  app.type("acme/widget")
  press("up", "ctrl+u")
  app.input("\x1b[200~Mi\u202ene\x1b[201~")
  assert.deepEqual([form()[5], details().Session], ["▎Mi\ufffdne", "Mi\ufffdne"])
  app.input("\x1b[200~\x07\x1b[201~")
  assert.doesNotMatch(screen(), /[\u202e\x07]/)
  press("enter")
  assert.deepEqual([now(), details().why, results], ["Session base name contains controls.", "Session base name contains controls.", []])
  press("backspace", "enter")
  assert.equal(results[0]!.baseName, "Mi\u202ene", "it's the user's name")
})

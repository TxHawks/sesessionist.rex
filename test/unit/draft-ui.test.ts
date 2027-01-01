// The screens that ask for a new session's layout and name, in the launcher's frame, each on its own: what the rail's steps,
// the details, the bar and the footer say. Real directories and Git; a stand-in for what the controller offers.
// Covers B18 (presets by display name, found by name or ID), B19 (the name field), B6 and B7 as far as the field says them
// before Enter, B35 (that a worktree will be asked for), and docs/briefs/columns/3-lists.md. The way through them is in
// adhoc-ui.test.ts, and Clone repo's form in clone-form.test.ts.
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi, Screen } from "../../src/app/api.ts"
import type { Preset } from "../../src/types.ts"
import { createNameField, createPresetList } from "../../src/ui/adhoc.ts"
import type { Draft } from "../../src/ui/draft.ts"
import type { ListResult } from "../../src/ui/list.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import { clickRail, detailsOf, enterOf, highlightedIn, noteOf, railOf, readDetails, rowsOf, underlinedIn } from "../support/screen.ts"

interface Cleanup { after(fn: () => void): void }

const PRESETS: Record<string, Preset> = {
  code: { label: "Coding", tabs: [{ label: "edit", layout: { split: "columns", first: {}, second: {} } }, { layout: {} }] },
  base: { tabs: [{ layout: {} }] },
  docs: { tabs: [{ layout: {} }] },
}

/** A home with a linked base directory, and a folder in it. */
function scratch(t: Cleanup) {
  const root = realpathSync(mkdtempSync("/tmp/sst-draft-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const [home, data] = [join(root, "home"), join(root, "data")]
  for (const path of [home, join(data, "api")]) mkdirSync(path, { recursive: true })
  symlinkSync(data, join(home, "code"))
  return { home, data, api: join(data, "api") }
}

const SIZE = { columns: 130, rows: 40 }

/** Show the screen that `make` makes from the launcher's side of things. */
function show<R>(home: string, make: (app: AppApi) => Screen<ListResult<R>>, { labels = [] as string[], presets = PRESETS, size = SIZE } = {}) {
  let result: ListResult<R> | undefined
  const api = {
    context: { home, env: process.env, definitions: { version: 1, projects: {}, presets: {
      ...presets, ...(presets.code && { code: { ...presets.code, base_dir: join(home, "code") } }),
    } } },
    snapshot: { running: [], associations: {}, labels }, redraw: () => app.frame.redraw(),
  } as unknown as AppApi
  const made = make(api)
  made.open((value) => (result = value))
  const app = createTestApp({ view: made.view, keys: made.keys, mouse: true, ...size })
  const screen = () => app.screen().map((line) => line.trimEnd()).join("\n")
  return {
    app, screen, result: () => result, rail: () => railOf(app), enter: () => enterOf(app), note: () => noteOf(app),
    says: (...labels: string[]) => labels.map((label) => detailsOf(app)[label]),
    async waitFor(text: string) {
      for (const deadline = Date.now() + 10_000; !screen().includes(text); await sleep(5)) {
        if (Date.now() > deadline) throw new Error(`never shown: ${text}\n${screen()}`)
      }
    },
    /** Click on a step, and say what the screen's result is then. */
    click(text: string) {
      clickRail(app, text)
      return result?.key
    },
  }
}

const layoutFor = (draft: Partial<Draft>, highlight?: string) => (app: AppApi) => createPresetList(app, { draft, highlight })

// ---- Layout ---------------------------------------------------------------------

test("the layouts are listed with their size, beside what the highlighted one would give", (t) => {
  const { home, api } = scratch(t)
  const ui = show(home, layoutFor({ source: api, baseName: "api", asked: ["folder", "layout", "name"] }, "code"))
  assert.deepEqual(ui.rail(), ["New session", "✓ Folder", "~/code/api", "● Layout", "Coding", "○ Name"])
  assert.match(ui.app.screen()[1]!, /⚡ Which layout\? +3 items$/)
  assert.deepEqual(rowsOf(ui.app), ["\u{f009} base | 1 tab, 1 pane", "\u{f009} Coding | code · 2 tabs, 3 panes", "\u{f009} docs | 1 tab, 1 pane"])
  assert.match(highlightedIn(ui.app)!, /Coding/)
  assert.deepEqual(ui.says("Session", "Folder", "Layout"), ["api", "~/code/api", "Coding (code)  2 tabs, 3 panes"])
  assert.match(ui.screen(), / 1 edit {3}2 .*api$/m)
  assert.equal(ui.enter(), "Use Coding in ~/code/api")
  ui.app.press("up")
  assert.deepEqual([ui.rail()[4], ui.enter()], ["base", "Use base in ~/code/api"])
})

test("a layout is found by its name or its ID, which is marked where it matched", (t) => {
  const { home, api } = scratch(t)
  const ui = show(home, layoutFor({ source: api, baseName: "api" }))
  const found = () => [rowsOf(ui.app).length, underlinedIn(ui.app)]
  ui.app.type("code")
  assert.deepEqual(found(), [1, ["code"]])
  ui.app.press("ctrl+u")
  ui.app.type("o") // a name that matches decides
  assert.deepEqual(found(), [2, ["o", "o"]])
  ui.app.press("ctrl+u")
  ui.app.type("tab")
  assert.match(ui.screen(), /No matches$/m)
  assert.equal(ui.app.find("Session  "), null, "as in every list, nothing is said about no row")
  ui.app.press("enter")
  assert.equal(ui.result(), undefined)
})

test("a match keeps the other styles of its row, and an accent stays with its letter", (t) => {
  const { home, api } = scratch(t)
  // The first one is highlighted, which has colours of its own.
  const presets = { beach: { ...PRESETS.docs!, label: "A cafe" }, tea: { ...PRESETS.docs!, label: "Old cafe\u0301" } }
  const ui = show(home, layoutFor({ source: api, baseName: "api" }), { presets })
  const row = () => {
    const { x, y } = ui.app.find("Old caf")!
    return Array.from({ length: 50 }, (_, at) => ui.app.cell(x + at, y)!)
  }
  const plain = row()
  for (const [text, matched] of [["cafe", "cafe\u0301"], ["ea", "ea"]] as const) { // in its name, in its ID
    ui.app.press("ctrl+u")
    ui.app.type(text)
    assert.equal(row().filter(({ underline }) => underline).map((cell) => cell.text).join(""), matched)
    assert.deepEqual(row().map((cell) => cell.text), plain.map((cell) => cell.text))
    assert.deepEqual(row().map((cell, at) => cell.underline ? plain[at] : cell), plain)
  }
})

test("a click on a step that's done ends the screen with it; a launch chosen whole has nothing to go back to", (t) => {
  const { home, api } = scratch(t)
  const draft: Partial<Draft> = { source: api, baseName: "api" }
  assert.equal(show(home, layoutFor({ ...draft, asked: ["folder", "layout", "name"] })).click("Folder"), "folder")
  assert.equal(show(home, layoutFor({ ...draft, asked: ["folder", "layout", "name"] })).click("Name"), undefined)
  assert.equal(show(home, layoutFor(draft)).click("Folder"), undefined)
})

// ---- Name ------------------------------------------------------------------------

const nameFor = (draft: Partial<Draft>, text: string) => (app: AppApi) => createNameField(app, { draft, text })

test("the name is checked while it's typed, and the details show the session it would make", (t) => {
  const { home, api } = scratch(t)
  const ui = show(home, nameFor({ source: api, presetId: "code", asked: ["layout", "folder", "name"] }, "api"), { labels: ["Straße", "desk"] })
  assert.deepEqual(ui.rail(), ["New session", "✓ Layout", "Coding", "✓ Folder", "~/code/api", "● Name", "api"])
  assert.match(ui.app.screen()[1]!, /⚡ api +✓ free$/)
  assert.deepEqual(ui.says("Session", "Folder", "Layout"), ["api", "~/code/api", "Coding (code)  2 tabs, 3 panes"])
  assert.match(ui.screen(), / 1 edit {3}2 .*api$/m)
  assert.equal(ui.enter(), "Start api in ~/code/api with Coding")

  const retype = (text: string) => (ui.app.press("ctrl+u"), ui.app.type(text))
  retype(" DESK ")
  assert.deepEqual([ui.note(), ui.enter()], ["A running session has this name", "Try to start DESK in ~/code/api with Coding"])
  retype("STRASSE")
  assert.equal(ui.note(), "A running session has this name", "as the launch compares them")
  retype("desk 2")
  assert.equal(ui.note(), "✓ free")
  retype("  ")
  assert.deepEqual([ui.note(), ui.enter()], ["Session base name must be 1 to 128 characters after trimming.", "Explain why this can't be a name"])
  assert.deepEqual(ui.says("Session"), ["—"])
  ui.app.press("enter")
  assert.deepEqual(ui.result(), { key: "enter", query: "  " }, "it's the launch that refuses")
})

test("for a source with worktrees, one is chosen next, and the name is only the first part of the session's", async (t) => {
  const { home } = scratch(t)
  const git = ScratchGit.create(t)
  git.install(t)
  git.addCheckout(git.bareContainer("atlas"), "review", "topic")
  const draft = { source: git.path("atlas"), presetId: "base", asked: ["folder", "layout", "name"] } as const
  const ui = show(home, nameFor(draft, "atlas"), { labels: ["atlas"] })
  await ui.waitFor("○  Worktree")
  assert.equal(ui.enter(), "Choose a worktree for atlas")
  assert.equal(ui.note(), "A running session has this name")
  const hot = ui.app.cell(ui.app.find("● ")!.x, ui.app.find("● ")!.y).fg
  const said = ui.app.find("A running session")!
  assert.notEqual(ui.app.cell(said.x, said.y).fg, hot, "it's no problem for atlas · review")
  ui.app.type(" 2")
  assert.equal(ui.note(), "✓ free")
  assert.match(show(home, layoutFor({ ...draft, baseName: "atlas" })).screen(), /○ {2}Name\n/)
  const layout = show(home, layoutFor({ ...draft, baseName: "atlas" }))
  await layout.waitFor("○  Worktree")
})

test("a source that Git refuses is refused before Enter, which only tries", async (t) => {
  const { home, data } = scratch(t)
  const ui = show(home, nameFor({ source: join(data, "gone"), presetId: "base" }, "gone"))
  await ui.waitFor("Unavailable: Directory not found: ")
  assert.equal(ui.enter(), "Try to start gone in ~/code/gone with base")
  assert.doesNotMatch(ui.screen(), /█/)
})

test("what's wrong with a name can be read in the smallest pane", (t) => {
  const { home, api } = scratch(t)
  const { app } = show(home, nameFor({ source: api, presetId: "code" }, ""), { size: { columns: 20, rows: 10 } })
  assert.match(readDetails(app), /Sessionbasenamemustbe1to128charactersaftertrimming\./)
})

test("both screens can be used and read down to 20×10", (t) => {
  const { home, api } = scratch(t)
  for (const [columns, rows] of [[96, 44], [80, 24], [40, 16], [20, 10]] as const) {
    const size = { columns, rows }
    const layout = show(home, layoutFor({ source: api, baseName: "api", asked: ["folder", "layout", "name"] }, "docs"), { size })
    assert.match(layout.screen(), /▎.*docs/u, layout.screen())
    const name = show(home, nameFor({ source: api, presetId: "code", asked: ["folder", "layout", "name"] }, "api"), { size })
    assert.match(name.screen(), /⚡ api/)
    assert.match(name.screen(), /Session +api/)
    for (const ui of [layout, name]) assert.equal(ui.app.frame.cursor !== null, true)
    if (columns >= 80) assert.match(name.app.screen()[1]!, /~\/code\/api › Coding › Name$|SE\/SESSION\/IST +~\/code\/api › Coding › Name$/)
  }
})

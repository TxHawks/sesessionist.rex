// The folder screen (src/ui/folders.ts) on a test screen: the columns, what's typed and found, the Create line, every key
// and click, what the screen ends with, and choosing where to clone. Real temporary directories, and a stand-in zoxide or
// none. What a text finds is in folders-*.test.ts, and what a draft makes of the result in adhoc-ui.test.ts.
import assert from "node:assert/strict"
import { existsSync, readdirSync, rmSync, symlinkSync } from "node:fs"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import { stepsSection } from "../../src/app/steps.ts"
import { createFolders } from "../../src/ui/folders.ts"
import type { FoldersOptions, FoldersResult } from "../../src/ui/folders.ts"
import { createDirectory } from "../../src/launch/paths.ts"
import type { NewDirectory } from "../../src/launch/paths.ts"
import { scratch } from "../support/folders.ts"
import type { Scratch } from "../support/folders.ts"

type Size = { columns: number; rows: number }

const STEPS = [{ id: "layout", name: "Layout", value: [{ text: "Coding" }] }, { id: "folder", name: "Folder" }, { id: "name", name: "Name" }]

/** The screen, once its columns have come to rest. */
function open(t: TestContext, options: Omit<FoldersOptions, "steps">, size: Size = { columns: 136, rows: 44 }) {
  const results: FoldersResult[] = []
  const folders = createFolders({ steps: (press) => [stepsSection("New session", STEPS, "folder", press)], ...options })
  const show = () => folders.open((result) => {
    results.push(result)
    folders.close!()
  })
  show()
  t.after(folders.leave)
  /** Keys that the screen left to the launcher. */
  const missed: string[] = []
  const app = createTestApp({ view: folders.view, mouse: true, ...size, keys(key) {
    if (!folders.keys(key)) missed.push(key.text)
    return true
  } })
  const rest = () => {
    for (let frames = 0; frames < 40; frames++) app.advance(20)
  }
  const ui = {
    app, results, missed, show, folders, rest,
    press(...keys: string[]) {
      for (const key of keys) app.press(key)
      rest()
    },
    type(text: string) {
      app.type(text)
      rest()
    },
    click(text: string, times = 1) {
      const at = app.find(text)
      assert.ok(at, `no ${text} in\n${ui.screen()}`)
      for (; times > 0; times--) app.click(at.x, at.y)
      rest()
    },
    screen: () => app.screen().join("\n"),
    /** The highlighted row, without its icon. */
    marked: () => app.screen().find((line) => line.includes("▌"))?.split("▌")[1]!.replace(/^\S +/u, "").split(/ {2,}/)[0],
    /** The line with the text field. */
    bar: () => app.screen().find((line) => line.includes("⚡"))!.replace(/^.*⚡ /, "").replace(/ {3,}/, " | "),
    /** What Enter does, and the hints. */
    footer: () => app.screen().findLast((line) => line.trim() !== "")!.replace(/^.*↵ +/, "").trim().replace(/ {4,}/g, " | "),
  }
  rest()
  return ui
}

type Ui = ReturnType<typeof open>

/** The columns of the body, from the top: the names in each, without icons and what's beside them. */
function columns(app: ReturnType<typeof createTestApp>, ...edges: number[]): string[][] {
  const lines = app.screen()
  const top = lines.findIndex((line) => line.includes("──")) + 2
  return edges.map((from, nth) => lines.slice(top, -2)
    .map((line) => line.slice(from, edges[nth + 1]).replace(/^[ ▌]*\S +/u, "").trimEnd().split(/ {2,}/)[0]!.trim()).filter(Boolean))
}

/** Wait for what the disk or zoxide answers. The limit only detects a hang. */
async function until(check: () => boolean, what: () => string): Promise<void> {
  const deadline = Date.now() + 10_000
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`never happened: ${what()}`)
    await sleep(5)
  }
}
const found = (ui: Ui) => until(() => {
  ui.rest()
  return /of [\d,]+ folders/.test(ui.bar())
}, ui.screen)

// ---- Browsing

test("the columns are the folder's siblings, what's in it, and a look into the highlighted folder", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/src/", "code/api/docs/", "code/api/package.json", "code/web/", "code/.cache/", "notes/", "work/", ".config/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  const edges = ["notes", "api", "docs"].map((name) => ui.app.find(name)!.x - 4)
  assert.deepEqual(columns(ui.app, ...edges), [["code", "notes", "work"], ["api", "web"], ["api", "Node · 2 folders · 1 file", "docs", "src", "package.json"]])
  assert.equal(ui.marked(), "api")
  assert.equal(ui.bar(), "~/code/find a folder: v/fe, or name a new one | 2 items")
  assert.equal(ui.footer(), "Start in ~/code/api | ← → out, in | ⌥ P places | ⌥ . hidden | esc back")
})

test("→ goes into the highlighted folder; ← and Backspace go out, to the folder that was left, though it's hidden", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/web/src/deep/", "notes/", ".config/rex/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.press("down", "right")
  assert.match(ui.bar(), /^~\/code\/web\/find .* 1 item$/)
  assert.equal(ui.marked(), "src")
  ui.press("right", "right")
  assert.match(ui.bar(), /^~\/code\/web\/src\/deep\/find /)
  assert.match(ui.screen(), /No folders in here/)
  ui.press("right")
  assert.match(ui.bar(), /^~\/code\/web\/src\/deep\/find /, "there's nowhere to go")
  ui.press("backspace", "left", "left")
  assert.match(ui.bar(), /^~\/code\/find /)
  assert.equal(ui.marked(), "web")
  ui.press("left")
  assert.equal(ui.marked(), "code")

  const hidden = open(t, { context: context(), state: { folder: at(".config"), text: "" } })
  hidden.press("left")
  assert.equal(hidden.marked(), ".config")
  hidden.press("up", "down")
  assert.equal(hidden.marked(), ".config", "it's still there")
  const root = open(t, { context: context(), state: { folder: "/", text: "" } })
  root.press("left")
  assert.match(root.bar(), /^\/find /)
})

test("⌥ . shows hidden folders, and hides them again", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/.cache/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  assert.doesNotMatch(ui.screen(), /\.cache/)
  ui.press("alt+.")
  assert.match(ui.screen(), /\.cache[^]*⌥ \. hide dots/)
  ui.press("alt+.")
  assert.doesNotMatch(ui.screen(), /\.cache/)
})

test("places are the home and base directories, then those used often; ⌥ P and ⌥ ⇧ P go through them, and a click goes there", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("code/api/", "sites/blog/", "tools/main/")
  zoxide([at("tools/main"), at("code/api")])
  const presets = { code: { base_dir: at("code"), tabs: [] }, site: { base_dir: at("sites"), tabs: [] } }
  const ui = open(t, { context: context({ presets }), state: { folder: at("code"), text: "" } })
  await until(() => (ui.rest(), ui.screen().includes("Often")), ui.screen)
  const rail = ui.app.screen().map((line) => line.slice(0, 28).trim().replace(/^\S +/u, "")).filter(Boolean)
  assert.deepEqual(rail.slice(-8), ["Name", "Places", "Home", "code", "sites", "Often", "tools/main", "api"])
  const where = () => ui.bar().split("find")[0]
  const seen = Array.from({ length: 5 }, () => (ui.press("alt+p"), where()))
  assert.deepEqual(seen, ["~/sites/", "~/tools/main/", "~/code/api/", "~/", "~/code/"])
  ui.press("alt+shift+p")
  assert.equal(where(), "~/")
  ui.app.input("\x1bP") // as a terminal without the kitty keyboard protocol sends it
  ui.rest()
  assert.equal(where(), "~/code/api/")
  ui.click("tools/main")
  assert.equal(where(), "~/tools/main/")
  ui.press("left") // to where no place is
  assert.equal(where(), "~/tools/")
  ui.press("alt+shift+p")
  assert.equal(where(), "~/")
})

// ---- Typing

test("results are grouped, whole paths elsewhere, and the best one is highlighted", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("code/vex/fe/", "code/vex/fe-old/", "far/vub/feeds/")
  zoxide([at("far/vub/feeds")])
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, layout: "Coding" })
  ui.type("v/fe")
  await found(ui)
  const list = ui.app.screen().slice(4, 13).map((line) => line.slice(30, 92).replace(/^[ ▌]*\S +/u, "").trim())
  assert.deepEqual(list, ["fe is already in ~/code/vex", "", "In ~/code", "vex/fe", "vex/fe-old", "", "Elsewhere", "~/far/vub/feeds", ""])
  assert.equal(ui.marked(), "vex/fe")
  assert.match(ui.bar(), /^~\/code\/v\/fe {2}⇥ ~\/code\/vex\/fe \| 3 of \d+ folders$/)
  assert.equal(ui.footer(), "Start in ~/code/vex/fe with Coding | tab expand | ← clear | esc back")
  ui.press("left")
  assert.match(ui.bar(), /^~\/code\/find /, "← clears it")
})

test("the rest of a name is shown after the text, and Tab writes out a short path", async (t) => {
  const { at, make, context } = scratch(t)
  make("ai-foo/gogo/ohoh/inner/", "ai-foo/gogo/other/")
  const ui = open(t, { context: context(), state: { folder: at(""), text: "" } })
  ui.press("tab")
  assert.match(ui.bar(), /^~\/find /, "without text, nothing")
  ui.type("ai")
  await found(ui)
  assert.match(ui.bar(), /^~\/ai-foo \|/)
  ui.type("-/gg/oo")
  assert.match(ui.bar(), /^~\/ai-\/gg\/oo {2}⇥ ~\/ai-foo\/gogo\/ohoh \|/)
  ui.press("tab")
  assert.match(ui.bar(), /^~\/ai-foo\/gogo\/ohoh\/find /)
  assert.equal(ui.marked(), "inner")
  ui.type("~/a/go/new")
  assert.match(ui.bar(), /~\/a\/go\/new {2}⇥ ~\/ai-foo\/gogo\/new \|/)
  ui.press("tab")
  assert.match(ui.bar(), /^~\/ai-foo\/gogo\/new \|/)
  assert.equal(ui.marked(), "Create ~/ai-foo/gogo/new")
  ui.press("ctrl+u")
  ui.type("o/")
  ui.press("down", "tab")
  assert.equal(ui.bar().split("find")[0], "~/ai-foo/gogo/ohoh/inner/", "it goes where the highlight was moved to")
})

test("a whole name with a slash goes in at once, and the text is edited like any other", (t) => {
  const { at, make, context } = scratch(t)
  make("code/web/", "code/api/")
  const ui = open(t, { context: context(), state: { folder: at(""), text: "" } })
  ui.type("code/w")
  assert.match(ui.bar(), /^~\/code\/web \|/)
  ui.press("ctrl+a")
  ui.type("x")
  assert.match(ui.bar(), /^~\/code\/xw/)
  ui.press("ctrl+k")
  ui.app.input("\x1b[200~~/code/ap\x1b[201~") // pasted before the cursor would be ~/code/x~/code/ap
  assert.match(ui.bar(), /^~\/code\/x~\/code\/ap/)
  ui.press("ctrl+u")
  ui.app.input("\x1b[200~~/code/ap\x1b[201~")
  assert.match(ui.bar(), /^~\/code\/api \|/)
})

// ---- The Create line

test("the Create line says what would be made and where, or why nothing would", (t) => {
  const { at, make, context } = scratch(t)
  make("code/vex/fe/", "code/web/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  const says = (text: string) => {
    ui.press("ctrl+u")
    ui.type(text)
    return ui.app.screen()[4]!.slice(29, 92).replace(/^[ ▌]*\S +/u, "").trim()
  }
  assert.match(says("ve/new one"), /^Create ~\/code\/vex\/new one +⌥ N$/)
  assert.equal(says("web"), "web is already here")
  assert.equal(says("ve/FE"), "fe is already in ~/code/vex")
  assert.equal(says("ve/"), "Name a new one in ~/code/vex")
  assert.equal(says("ex/new"), "No `ex` folder to create `new` in")
  assert.equal(says("zz/"), "No `zz` folder")
  assert.equal(says(".."), "")
  assert.equal(says("\u202ea/b\u202e"), "No `\ufffda` folder to create `b\ufffd` in")
  ui.press("ctrl+u")
  assert.doesNotMatch(ui.screen(), /Create |is already|Name a new one|No `/, "without text there's no such line")
})

test("the highlight starts on a new folder only if that's likelier meant; ⌥ N takes it anyway", (t) => {
  const { at, make, context } = scratch(t)
  make("code/web-site/", "code/api/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.type("web")
  assert.equal(ui.marked(), "web-site")
  ui.press("enter")
  ui.show()
  ui.press("up")
  assert.equal(ui.marked(), "Create ~/code/web")
  assert.match(ui.screen(), /Created when you choose it/)
  assert.match(ui.footer(), /^Create and start in ~\/code\/web /)
  ui.press("down", "alt+n")
  ui.show()
  ui.press("ctrl+u")
  ui.type("fresh")
  assert.equal(ui.marked(), "Create ~/code/fresh")
  ui.press("enter")
  assert.deepEqual(ui.results.map(({ key, path }) => [key, path]), [["enter", at("code/web-site")], ["enter", at("code/web")], ["enter", at("code/fresh")]])
  assert.deepEqual(ui.results.map((result) => "create" in result && result.create!.path), [false, at("code/web"), at("code/fresh")])
  assert.equal(existsSync(at("code/web")) || existsSync(at("code/fresh")), false, "the screen itself creates nothing")
})

test("with nothing to choose or create Enter does nothing; in an empty folder it goes on with that one", (t) => {
  const { at, make, context } = scratch(t)
  make("code/empty/", "code/files/readme.txt", "code/files/.git/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.type("zz/new")
  assert.match(ui.footer(), /^← clear \| esc back$/)
  ui.press("enter", "alt+n")
  assert.deepEqual(ui.results, [])
  ui.press("left", "right")
  assert.match(ui.footer(), /^Start in ~\/code\/empty /)
  ui.press("enter")
  ui.show()
  ui.press("left", "down", "right")
  assert.match(ui.screen(), /No folders in here[^]*readme\.txt/, "the look is into the folder itself")
  ui.press("enter")
  assert.deepEqual(ui.results, [{ key: "enter", path: at("code/empty") }, { key: "enter", path: at("code/files") }])
})

// ---- What's found meanwhile

test("the screen works while zoxide hangs; as more folders are found, an untouched highlight follows the best match", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("code/cobweb/", "far/web/", "far/web-two/")
  zoxide(`while [ -e '${at("hold")}' ]; do /bin/sleep 0.02; done; echo '${at("far/web")}'; echo '${at("far/web-two")}'`)
  make("hold")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.type("web")
  assert.match(ui.bar(), /still looking…$/)
  assert.equal(ui.marked(), "cobweb")
  const moved = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  moved.type("web")
  moved.press("up")
  assert.equal(moved.marked(), "Create ~/code/web")
  const back = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  back.type("web")
  back.press("enter")
  back.show()
  rmSync(at("hold"))
  for (const each of [ui, moved, back]) await found(each)
  assert.equal(ui.marked(), "~/far/web")
  assert.equal(moved.marked(), "Create ~/code/web", "one that was moved stays")
  assert.equal(back.marked(), "cobweb", "and so does the one that was chosen, on Back")
})

/** A zoxide that answers with these once `go` is called. */
function heldZoxide({ at, make, zoxide }: Scratch, ...paths: string[]) {
  make("hold")
  zoxide(`while [ -e '${at("hold")}' ]; do /bin/sleep 0.02; done; ${paths.map((path) => `echo '${at(path)}'`).join("; ")}`)
  return { go: () => rmSync(at("hold")) }
}

test("similar folders are shown only once it's sure that nothing fits better, and until then nothing stands in for them", async (t) => {
  const fx = scratch(t)
  const { at, make, context } = fx
  make("code/harvest/scripts/", "far/harvest/src/", "far/notes/")
  const { go } = heldZoxide(fx, "far/notes", "far/harvest/src")
  const [ui, none] = [0, 1].map(() => open(t, { context: context(), state: { folder: at("code"), text: "" } })) as [Ui, Ui]
  ui.type("ha/sr")
  none.type("hv/sr")
  for (const each of [ui, none]) {
    assert.match(each.screen(), /Still looking…/)
    assert.doesNotMatch(each.screen(), /scripts|Similar/)
    assert.match(each.screen(), /Create ~\/code\/harvest\/sr /, "it can still be created")
    assert.equal(each.marked(), undefined, "but it isn't likelier meant")
    assert.doesNotMatch(each.bar(), /⇥/)
    each.press("tab", "enter")
    assert.deepEqual(each.results, [])
  }
  go()
  for (const each of [ui, none]) {
    const seen = new Set<string>()
    await until(() => {
      each.rest()
      for (const line of each.screen().match(/(Similar|In|Elsewhere)\b.*?(?= {2}|\n)/g) ?? []) seen.add(line)
      return /of [\d,]+ folders/.test(each.bar())
    }, each.screen)
    assert.deepEqual([...seen], each === ui ? ["Elsewhere"] : ["Similar in ~/code", "Similar elsewhere"])
  }
  assert.equal(ui.marked(), "~/far/harvest/src")
  assert.doesNotMatch(ui.screen(), /scripts/)
  assert.equal(none.marked(), "harvest/scripts")
  none.press("ctrl+u")
  none.app.input("\x1b[200~../fr\x1b[201~") // typed, ../ goes there at once
  none.rest()
  assert.match(none.screen(), /Similar folders *\n.* ~\/far/)
})

test("while similar folders are held back, Enter creates none by itself, but one that the user chose", async (t) => {
  const fx = scratch(t)
  const { at, make, context } = fx
  make("code/sesessionist/", "far/sst/", "notes/")
  const { go } = heldZoxide(fx, "far/sst")
  const typed = (folder: string) => {
    const ui = open(t, { context: context(), state: { folder: at(folder), text: "" } })
    ui.type("sst")
    return ui
  }
  const [ui, moved, direct, left, empty] = [typed("code"), typed("code"), typed("code"), typed("code"), typed("notes")]
  assert.match(ui.screen(), /Create ~\/code\/sst .*⌥ N[^]*Still looking…/)
  assert.equal(ui.marked(), undefined)
  ui.press("enter")
  assert.deepEqual(ui.results, [])
  moved.press("down")
  assert.equal(moved.marked(), "Create ~/code/sst")
  moved.press("enter")
  direct.press("alt+n")
  for (const { results: [result] } of [moved, direct]) assert.equal((result as { create: NewDirectory }).create.path, at("code/sst"))

  // Nobody chose the highlight that it had when it was left.
  assert.equal(empty.marked(), "Create ~/notes/sst", "nothing is held back here")
  for (const each of [moved, left, empty]) {
    if (each !== moved) each.press("escape")
    each.show()
  }
  go()
  for (const each of [ui, moved, left, empty]) await found(each)
  assert.deepEqual([ui, left, empty].map((each) => each.marked()), ["~/far/sst", "~/far/sst", "~/far/sst"])
  assert.equal(moved.marked(), "Create ~/code/sst")
})

test("a folder that the highlight was moved to stays, however many better ones are found", async (t) => {
  const fx = scratch(t)
  const { at, make, context } = fx
  const names = Array.from({ length: 41 }, (_, nth) => `a${String(nth).padStart(2, "0")}`)
  make(...names.map((name) => `code/${name}/x/`), "far/a/b/")
  const { go } = heldZoxide(fx, "code/a40", "far/a/b")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } }, { columns: 136, rows: 140 })
  ui.type("a/")
  for (let presses = 0; presses < 58; presses++) ui.app.press("down")
  assert.equal(ui.marked(), "a29")
  const untouched = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  untouched.type("a/")
  go()
  for (const each of [ui, untouched]) await found(each)
  assert.equal(untouched.marked(), "a40", "it's the best one now, which pushes a29 out")
  assert.doesNotMatch(untouched.screen(), /a29/)
  assert.equal(ui.marked(), "a29")
  assert.deepEqual(ui.screen().match(/In ~\/code|Elsewhere/g), ["In ~/code", "Elsewhere"], "it's among those from here")
  ui.press("enter")
  assert.equal(ui.results[0]!.path, at("code/a29"))
})

test("a folder elsewhere that the highlight was moved to is there at once on a new screen with the same state", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("far/web-1/", "far/web-2/", "notes/")
  zoxide([at("far/web-1"), at("far/web-2")])
  const state = { folder: at("notes"), text: "" }
  const ui = open(t, { context: context(), state })
  ui.type("web")
  await found(ui)
  ui.press("up", "up", "up")
  assert.equal(ui.marked(), "~/far/web-1")
  ui.press("down")
  const again = open(t, { context: context(), state })
  assert.equal(again.marked(), "~/far/web-2")
  again.press("enter")
  assert.equal(again.results[0]!.path, at("far/web-2"))
})

test("a similar folder that was highlighted is there again only if still nothing fits better", async (t) => {
  const fx = scratch(t)
  const { at, make, zoxide, context } = fx
  make("code/harvest/scripts/", "code/harvest/spare/", "code/.hat/sr/", "code/.hat-two/", "far/harvest/src/", "far/notes/")
  zoxide([at("far/notes")])
  const start = async (moves: string[]) => {
    const state = { folder: at("code"), text: "" }
    const ui = open(t, { context: context(), state })
    ui.type("ha/sr")
    await found(ui)
    assert.match(ui.screen(), /Similar in ~\/code/)
    ui.press(...moves)
    return { ui, state }
  }
  const [untouched, moved, same] = [await start([]), await start(["down"]), await start(["down"])]
  assert.deepEqual([untouched, moved].map(({ ui }) => ui.marked()), ["harvest/spare", "harvest/scripts"])
  const toggled = await start(["down", "alt+."])
  assert.equal(toggled.ui.marked(), ".hat/sr")
  assert.doesNotMatch(toggled.ui.screen(), /Similar|scripts|spare/)
  toggled.ui.press("ctrl+u")
  toggled.ui.type("htt")
  toggled.ui.press("down")
  assert.equal(toggled.ui.marked(), ".hat-two")
  toggled.ui.press("alt+.")
  assert.equal(toggled.ui.marked(), ".hat-two", "it stays, as nothing fits")
  assert.match(toggled.ui.screen(), /Similar in ~\/code/)

  same.ui.press("escape")
  const again = open(t, { context: context(), state: same.state })
  await found(again)
  assert.equal(again.marked(), "harvest/scripts")
  assert.match(again.screen(), /Similar in ~\/code/)

  const { go } = heldZoxide(fx, "far/harvest/src")
  const later = [untouched, moved].map(({ ui, state }) => {
    ui.press("escape")
    return open(t, { context: context(), state })
  })
  for (const ui of later) {
    assert.match(ui.screen(), /Still looking…/)
    assert.equal(ui.marked(), undefined)
  }
  go()
  for (const ui of later) {
    await found(ui)
    assert.equal(ui.marked(), "~/far/harvest/src")
    assert.doesNotMatch(ui.screen(), /Similar|scripts|spare/)
  }
})

test("a new folder that was chosen, or clicked, stays where it was shown, though another place fits better now", async (t) => {
  const fx = scratch(t)
  const { at, make, context } = fx
  make("code/abc/", "code/axy/")
  const { go } = heldZoxide(fx, "code/axy")
  const [ui, untouched] = [0, 1].map(() => open(t, { context: context(), state: { folder: at("code"), text: "" } })) as [Ui, Ui]
  for (const each of [ui, untouched]) each.type("a/new")
  ui.click("Create")
  go()
  for (const each of [ui, untouched]) await found(each)
  assert.equal(untouched.marked(), "Create ~/code/axy/new")
  assert.equal(ui.marked(), "Create ~/code/abc/new")
  ui.press("enter")
  assert.equal(ui.results[0]!.path, at("code/abc/new"))
})

test("a click on the Create line and one on what it says after more is typed aren't a double click", (t) => {
  const { at, make, context } = scratch(t)
  make("code/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.type("one")
  ui.click("Create")
  ui.type("s")
  ui.click("Create")
  assert.equal(ui.results.length, 0)
  ui.click("Create")
  assert.equal(ui.results[0]!.path, at("code/ones"))
})

test("a new folder's parent is the one that was there when it was first shown, however often more folders are found", async (t) => {
  const fx = scratch(t)
  const { at, make, context } = fx
  make("abc/", "xyz/", "far/")
  symlinkSync("abc", at("alias"))
  const { go } = heldZoxide(fx, "far")
  const ui = open(t, { context: context(), state: { folder: at(""), text: "" } })
  ui.type("alias/new")
  rmSync(at("alias"))
  symlinkSync("xyz", at("alias"))
  go()
  await found(ui)
  assert.equal(ui.marked(), "Create ~/alias/new")
  ui.press("enter")
  assert.equal(createDirectory((ui.results[0] as { create: NewDirectory }).create).ok, false)
  // Shown again, it's reviewed again.
  ui.show()
  ui.press("enter")
  assert.equal((ui.results[1] as { create: NewDirectory }).create.path, at("xyz/new"))
})

test("a folder that goes out of sight stays while it's highlighted, and Tab goes where the highlight is", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/.api/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "", hidden: true } })
  ui.type("api")
  ui.press("down", "alt+.")
  assert.equal(ui.marked(), ".api")
  ui.press("tab")
  assert.equal(ui.bar().split("find")[0], "~/code/.api/")
})

test("without a usable zoxide the screen says why, and works", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("code/api/")
  for (const [script, reason] of [
    [undefined, "zoxide not found on PATH."],
    ["exit 0", "zoxide returned no directories."],
    ["echo 'no \x1b[31mdatabase' >&2; echo more >&2; exit 3", "zoxide query failed (exit 3). no database"],
  ] as const) {
    if (script !== undefined) zoxide(script)
    const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
    await until(() => (ui.rest(), ui.screen().includes(reason)), ui.screen)
    assert.doesNotMatch(ui.screen(), /more/)
    ui.type("ap")
    assert.equal(ui.marked(), "api")
  }
})

test("zoxide is stopped when the screen is left for good, not when it goes on", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("code/api/", "hold")
  zoxide(`trap 'echo >"${at("stopped")}"; exit 1' TERM; echo >'${at("started")}'
while [ -e '${at("hold")}' ]; do /bin/sleep 0.02; done; echo '${at("code/api")}'`)
  const happens = (name: string) => until(() => existsSync(at(name)), () => name)
  const began = performance.now()
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  await happens("started")
  ui.press("enter")
  ui.show()
  await sleep(50)
  assert.equal(existsSync(at("stopped")), false)
  ui.folders.leave()
  await happens("stopped")
  assert.ok(performance.now() - began < 1900, "not because it took too long, which is 2 s")
})

// ---- What can't be read

test("a folder that isn't there, or can't be read, says so in the reason's own words", (t) => {
  const { at, make, lock, context } = scratch(t)
  make("code/locked/inside/")
  const gone = open(t, { context: context(), state: { folder: at("gone"), text: "" } })
  assert.match(gone.screen(), /Directory not found:$/m)
  assert.doesNotMatch(gone.screen(), /Start in/)
  gone.press("left")
  assert.equal(gone.marked(), "code", "there's a way out")
  if (process.getuid?.() === 0) return // root can read anything
  lock("code/locked")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  assert.match(ui.screen(), /Directory not accessible:/)
  assert.doesNotMatch(ui.screen(), /Empty/)
  ui.press("right")
  assert.match(ui.screen(), /Directory not accessible:/)
})

test("what macOS guards isn't looked into before it's opened, and the screen says so", (t) => {
  const { at, make, context } = scratch(t)
  make("Documents/secret/", "Documents/letter.txt")
  const ui = open(t, { context: context(), state: { folder: at(""), text: "" } })
  assert.equal(ui.marked(), "Documents")
  assert.match(ui.screen(), /macOS asks before this is read\./)
  assert.doesNotMatch(ui.screen(), /secret|letter|0 folders/)
  ui.press("right")
  assert.equal(ui.marked(), "secret")
})

// ---- The look into a folder

test("the look scrolls through what's in the folder by key and wheel, over the start of its README", (t) => {
  const { at, make, write, context } = scratch(t)
  make(...Array.from({ length: 60 }, (_, nth) => `code/api/d${String(nth).padStart(2, "0")}/`))
  write("code/api/README.md", "# The *API*\n\nIt answers.\n")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  assert.match(ui.screen(), /d00[^]*↓ \d+ more {3}⇧ ↑ ↓[^]*README\n[^]*The API\n[^]*It answers\./)
  ui.press("shift+down", "shift+down", "shift+down") // its name, what it is, a blank line
  ui.app.wheel(130, 20, "down")
  ui.rest()
  assert.doesNotMatch(ui.screen(), /d00/)
  assert.match(ui.screen(), /d01[^]*↑ 4 ↓ \d+ more[^]*README\n/)
  for (let presses = 0; presses < 80; presses++) ui.app.press("shift+down")
  assert.match(ui.screen(), /d59[^]*README\.md[^]*↑ \d+ more/)
  ui.press("shift+up")
  assert.match(ui.screen(), /↑ \d+ ↓ 1 more/, "one step back shows at once")
})

// ---- The mouse

test("a click highlights and a second one goes on; siblings, the bar's path, the look and steps are clicked to go there", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/web/src/", "notes/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.click("web")
  assert.equal(ui.marked(), "web")
  ui.click("src")
  assert.deepEqual([ui.bar().split("find")[0], ui.marked()], ["~/code/web/", "src"], "from the look")
  ui.click("~/")
  assert.deepEqual([ui.bar().split("find")[0], ui.marked()], ["~/", "code"], "it's highlighted on the way out")
  ui.press("right")
  ui.click("notes")
  assert.equal(ui.bar().split("find")[0], "~/notes/")
  ui.press("left", "up", "right")
  ui.app.wheel(60, 10, "down")
  ui.app.wheel(60, 10, "down")
  ui.rest()
  assert.equal(ui.marked(), "web", "the wheel stops at the end")
  ui.click("api", 2)
  ui.show()
  ui.type("x")
  ui.click("Create", 2)
  ui.show()
  ui.click("Layout")
  assert.deepEqual(ui.results.map(({ key, path }) => [key, path]), [["enter", at("code/api")], ["enter", at("code/x")], ["layout", undefined]])
})

test("Esc goes back, ⌥ G to GitHub only where it's offered, and Ctrl-C is left to the launcher", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  ui.press("alt+g")
  assert.deepEqual(ui.results, [])
  ui.press("ctrl+c")
  assert.deepEqual(ui.missed.at(-1), "c")
  ui.press("escape")
  const offered = open(t, { context: context(), state: { folder: at("code"), text: "" }, clones: true }, { columns: 170, rows: 40 })
  assert.match(offered.footer(), /⌥ G GitHub/)
  offered.press("alt+g")
  assert.deepEqual([...ui.results, ...offered.results], [{ key: "escape" }, { key: "alt+g" }])
})

// ---- Choosing where to clone

test("for a clone, its folder is suggested before anything is typed; any other folder gets the clone in it", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/web/")
  const clone = { repository: "vercel-labs/tui", name: "tui", session: "terminals" }
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, layout: "Coding", clone })
  assert.equal(ui.marked(), "Clone into ~/code/tui")
  assert.match(ui.screen(), /New folder for vercel-labs\/tui/)
  assert.match(ui.footer(), /^Clone into ~\/code\/tui as terminals with Coding \|/)
  const chosen = (...keys: string[]) => {
    ui.press(...keys)
    ui.show()
    return ui.results.at(-1)
  }
  assert.deepEqual(chosen("enter"), { key: "enter", path: at("code/tui") })
  ui.press("down")
  assert.match(ui.screen(), /Clones into ~\/code\/api\/tui/)
  assert.deepEqual(chosen("enter"), { key: "enter", path: at("code/api/tui") })
  ui.type("other")
  assert.equal(ui.marked(), "Clone into ~/code/other")
  assert.deepEqual(chosen("enter"), { key: "enter", path: at("code/other") })
  assert.deepEqual(readdirSync(at("code")), ["api", "web"])

  const nowhere = open(t, { context: context(), state: { folder: at("new/place"), text: "" }, clone })
  assert.equal(nowhere.marked(), "Clone into ~/new/place/tui")
  assert.doesNotMatch(nowhere.screen(), /not found/, "the clone makes its parents")
})

test("a folder with the clone's name is offered first, as it is", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/Tui/")
  const clone = { repository: "vercel-labs/tui", name: "tui", session: "tui" }
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, clone })
  assert.equal(ui.marked(), "Tui")
  assert.match(ui.screen(), /Tui +already there/)
  assert.doesNotMatch(ui.screen(), /Clones? into/)
  assert.match(ui.footer(), /^Use the one in ~\/code\/Tui /)
  ui.press("enter")
  assert.deepEqual(ui.results, [{ key: "enter", path: at("code/Tui") }])
})

test("that also holds if it's hidden, and by whatever name it's found", (t) => {
  const { at, make, context } = scratch(t)
  make("code/.github/", "code/web/", "old/.github/")
  const clone = { repository: "acme/.github", name: ".github", session: "github" }
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, clone })
  assert.equal(ui.marked(), ".github")
  ui.press("enter")
  ui.show()
  ui.type("~/old/.gi")
  ui.press("enter")
  assert.deepEqual(ui.results.map(({ path }) => path), [at("code/.github"), at("old/.github")])
})

test("a folder that was cloned into already is there too, whatever its name; the suggestion stays the first", (t) => {
  const { at, make, context } = scratch(t)
  make("code/again/", "code/api/")
  const clone = { repository: "vercel-labs/tui", name: "tui", session: "tui", made: new Set([at("code/again")]) }
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "again" }, clone })
  assert.equal(ui.marked(), "again")
  assert.match(ui.screen(), /again +already there/)
  assert.match(ui.footer(), /^Use the one in ~\/code\/again /)
  ui.press("enter")
  assert.deepEqual(ui.results, [{ key: "enter", path: at("code/again") }])
  ui.show()
  ui.press("left")
  assert.equal(ui.marked(), "Clone into ~/code/tui")
})

test("in the clone's own folder, however it was reached, that one is meant, not another clone in it", (t) => {
  const { at, make, write, context } = scratch(t)
  make("code/tui/main/", "code/tui/tui/", "code/made/", "code/api/", "bare/tui/objects/", "bare/tui/HEAD")
  write("code/tui/.git", "gitdir: ./.bare\n")
  write("code/tui/.bare/HEAD", "ref: refs/heads/main\n")
  const clone = { repository: "vercel-labs/tui", name: "tui", session: "tui", made: new Set([at("code/made")]) }
  const reach: Record<string, (ui: Ui) => void> = {
    "Tab": (ui) => (ui.type("tui"), ui.press("tab")), "→": (ui) => ui.press("right"), "a slash": (ui) => ui.type("tui/"),
    "a path": (ui) => ui.app.input("\x1b[200~~/code//tui/\x1b[201~"),
  }
  for (const [how, go] of Object.entries(reach)) {
    const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, clone })
    go(ui)
    ui.rest()
    assert.match(ui.bar(), /^~\/code\/tui\/name its folder/, how)
    assert.match(ui.footer(), /^Use the one in ~\/code\/tui /, how)
    assert.doesNotMatch(ui.screen(), /Clones? into/, how)
    ui.press("enter")
    assert.deepEqual(ui.results, [{ key: "enter", path: at("code/tui") }], how)
  }
  for (const folder of ["code/made", "bare/tui"]) {
    const ui = open(t, { context: context(), state: { folder: at(folder), text: "" }, clone })
    ui.press("enter")
    assert.deepEqual(ui.results, [{ key: "enter", path: at(folder) }])
    ui.show()
    ui.type("sub")
    assert.equal(ui.marked(), `Clone into ~/${folder}/sub`, "but it can be given a name in there")
  }
})

test("a folder that only has the clone's name, but is no repository, can have the clone in it", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/")
  const clone = { repository: "acme/code", name: "code", session: "code" }
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, clone })
  assert.equal(ui.marked(), "Clone into ~/code/code")
  assert.match(ui.footer(), /^Clone into ~\/code\/code /)
  ui.press("enter")
  assert.deepEqual(ui.results, [{ key: "enter", path: at("code/code") }])
})

test("another screen with the same state has the highlight where it was, though the user never moved it", async (t) => {
  const { at, make, zoxide, context } = scratch(t)
  make("code/", "old/tui/")
  zoxide([at("old/tui")])
  const clone = { repository: "vercel-labs/tui", name: "tui", session: "tui" }
  const state = { folder: at("code"), text: "" }
  const ui = open(t, { context: context(), state, clone })
  ui.type("tui")
  await found(ui)
  assert.equal(ui.marked(), "~/old/tui")
  ui.press("escape")
  ui.folders.leave()
  zoxide("sleep 5")
  const again = open(t, { context: context(), state, clone })
  assert.equal(again.marked(), "~/old/tui")
  again.press("enter")
  assert.deepEqual(again.results, [{ key: "enter", path: at("old/tui") }])
})

test("if what has the clone's name is no folder, no other one is highlighted in its place; Enter finds out what it is", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/", "code/web/", "code/tui")
  const clone = { repository: "vercel-labs/tui", name: "tui", session: "tui" }
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" }, clone })
  assert.equal(ui.marked(), undefined)
  assert.match(ui.screen(), /tui is already here/)
  ui.press("enter")
  assert.deepEqual(ui.results, [{ key: "enter", path: at("code/tui") }])
  ui.show()
  ui.press("down")
  assert.equal(ui.marked(), "api")
  const other = open(t, { context: context(), state: { folder: at("code"), text: "" }, clone })
  other.press("up")
  assert.equal(other.marked(), "web")
})

// ---- Names and paths

test("what's typed, a README and zoxide's own words can't turn the text around", async (t) => {
  const { at, make, write, zoxide, context } = scratch(t)
  make("code/api/")
  write("code/api/README.md", "all \u202ewell")
  zoxide("echo 'no \u202edatabase' >&2; exit 3")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  await until(() => (ui.rest(), ui.screen().includes("no  database")), ui.screen)
  assert.match(ui.screen(), /all well/)
  ui.type("a\u202eb")
  assert.match(ui.bar(), /^~\/code\/a\ufffdb/)
  assert.doesNotMatch(ui.screen(), /\u202e/)
})

test("of folders that look the same, a click in the look goes to the one that was clicked", (t) => {
  const { at, make, context } = scratch(t)
  make("code/api/one\ttwo/", "code/api/one\ntwo/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  const { x, y } = ui.app.find("one\ufffdtwo")!
  const seen = new Set([0, 1].map((nth) => {
    ui.app.click(x, y + nth)
    ui.rest()
    ui.press("enter")
    ui.show()
    ui.press("left")
    return ui.results.at(-1)!.path
  }))
  assert.deepEqual([...seen].sort(), [at("code/api/one\ttwo"), at("code/api/one\ntwo")])
})

test("a folder that's reached by its real path is where the bar shows it, and so is the way out", (t) => {
  const { at, make, context } = scratch(t)
  make("disk/real/api/", "notes/")
  symlinkSync("disk/real", at("code"))
  const presets = { code: { base_dir: at("code"), tabs: [] } }
  for (const way of [(ui: Ui) => ui.press("left"), (ui: Ui) => ui.click("~/")]) {
    const ui = open(t, { context: context({ presets }), state: { folder: at("notes"), text: "" } })
    ui.type(`${at("disk/real")}/`)
    assert.equal(ui.bar().split("find")[0], "~/code/")
    way(ui)
    assert.deepEqual([ui.bar().split("find")[0], ui.marked()], ["~/", "code"])
  }
})

test("what a folder is stays on one line if it fits, and its branch is beside it in the list", async (t) => {
  const { at, make, write, context } = scratch(t)
  make("code/api/src/", "code/api/package.json")
  write("code/api/.git/HEAD", "ref: refs/heads/topic\n")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  await until(() => (ui.rest(), /api +topic › /.test(ui.screen())), ui.screen)
  assert.match(ui.screen(), /topic · Node · 2 folders · 1 file\n/)
})

test("why there's nothing to create takes the lines it needs, and any path in the look can be scrolled to its end", (t) => {
  const { at, make, context } = scratch(t)
  const parts = ["a", "b", "c"].map((letter) => Array.from({ length: 50 }, (_, nth) => `${letter}${nth + 10}`).join(""))
  make(`code/${parts.join("/")}/`)
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } }, { columns: 80, rows: 24 })
  ui.type(`${"z".repeat(44)}/y`)
  assert.match(ui.screen(), /No\s+`z[^]*to create `y`\s+in\n/)
  ui.app.resize(44, 24)
  ui.rest()
  assert.match(ui.screen(), / No `z+…\n[^]*Inside[^]*more {3}⇧ ↑ ↓/, "cut under the bar")
  ui.press("shift+down", "shift+down", "shift+down")
  assert.match(ui.screen(), /to create `y` in\n/, "and whole in the details")
  ui.press("ctrl+u")
  ui.type("zz/y")
  assert.equal(ui.screen().match(/to create/g)!.length, 1, "it's said once if it fits")
  ui.app.resize(80, 24)
  ui.press("ctrl+u")
  ui.type("a/b/c")
  assert.ok(details(ui, 80).includes(parts.join("/")), ui.screen())
})

// ---- Sizes

/**
 * All that the details say, scrolled to their end and without what wraps it. If they're under the list, it's in there, too.
 */
function details(ui: Ui, columns: number): string {
  const { x } = columns >= 76 ? ui.app.find("0 folders ·") ?? ui.app.find("Created when") ?? { x: 49 } : { x: 0 }
  const seen = new Set<string>()
  for (let presses = 0; presses < 30; presses++) {
    for (const line of ui.app.screen()) if (!/[↑↵]/.test(line)) seen.add(line.slice(x).trim())
    ui.app.press("shift+down")
  }
  return [...seen].join("")
}

test("from 170×56 down to 20×10 the highlight is in view, and its whole path can be read", (t) => {
  const { at, make, context } = scratch(t)
  const deep = "code/a-long-directory-name/and-a-long-child-in-it"
  make(...Array.from({ length: 40 }, (_, nth) => `${deep}/folder-with-a-long-name-${nth}/`))
  const name = "folder-with-a-long-name-39"
  for (const [columns, rows] of [[170, 56], [120, 40], [112, 12], [96, 44], [80, 24], [76, 10], [75, 30], [44, 30], [44, 12], [20, 10]] as const) {
    for (const text of ["", "long-name-", "zz/new", "new"]) {
      const ui = open(t, { context: context(), state: { folder: at(deep), text: "" }, clones: true }, { columns, rows })
      const size = `${columns}×${rows} ${text}`
      ui.type(text)
      if (text === "zz/new") {
        const said = `${ui.screen()}\n${details(ui, columns)}` // a narrow pane's list may have to cut it
        assert.ok(said.includes("No `zz` folder"), `${size}: ${said}`)
        continue
      }
      if (text !== "new") for (let pages = 0; pages < 40; pages++) ui.app.press("pagedown")
      assert.ok(ui.screen().includes("▌"), `${size}: no highlight\n${ui.screen()}`)
      if (text === "new") {
        // What has no room goes from the path's start, and a hint isn't dropped for it.
        assert.match(ui.screen(), /▌\S? {2}Create (~|…)\/(\S+\/)?new( |$)/m, size)
        if (columns >= 44) assert.match(ui.footer(), /^Create and start in …\/(\S+\/)?new \| .*esc back$/, size)
      }
      const last = text === "new" ? text : name
      const whole = `~/${deep}/${last}`
      const seen = details(ui, columns)
      const apart = ui.bar().startsWith(`~/${deep}/`) && seen.includes(last) // the bar has the rest
      assert.ok(seen.includes(whole) || (apart && columns >= 76), `${size}: ${whole}\n${ui.screen()}`)
    }
  }
})

test("below 76 columns the list has all the width, with the facts under it", (t) => {
  const { at, make, write, context } = scratch(t)
  make("code/api/src/", "code/web/", "notes/")
  write("code/api/.git/HEAD", "ref: refs/heads/topic\n")
  make("code/api/.git/objects/")
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } }, { columns: 60, rows: 24 })
  assert.doesNotMatch(ui.screen(), /notes/)
  assert.match(ui.screen(), /Folder +~\/code\/api\n +Git +topic\n +Inside +2 folders · 0 files\n/)
  assert.match(ui.app.screen()[1]!, /Coding › Folder$/)
  ui.press("down")
  assert.match(ui.screen(), /Folder +~\/code\/web\n +Git +—\n +Inside +0 folders · 0 files\n/)
  ui.type("fresh")
  assert.match(ui.screen(), /Folder +~\/code\/fresh\n +Git +—\n +Inside +Created when you choose it\n/)
})

test("a pane that's resized while the columns are on their way ends with the highlight in view", (t) => {
  const { at, make, context } = scratch(t)
  make(...Array.from({ length: 80 }, (_, nth) => `code/d${nth}/x/y/z/w/v/`))
  const ui = open(t, { context: context(), state: { folder: at("code"), text: "" } })
  for (let presses = 0; presses < 60; presses++) ui.app.press("down")
  for (const [columns, rows] of [[80, 24], [40, 12], [20, 10], [170, 56], [111, 9], [1, 1], [120, 40]] as const) {
    ui.app.press(columns % 2 === 0 ? "right" : "left")
    ui.app.resize(columns, rows)
    ui.rest()
    if (rows > 1) assert.match(ui.screen(), /▌/, `${columns}×${rows}`)
  }
})

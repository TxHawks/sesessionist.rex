// Home in the launcher's frame: what the rail, the bar, the list, the details and the footer say, what a click does, and what
// gives way in a small pane.
// The rows are the catalog's own (src/catalog/rows.ts), over a file system that is made up.
import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp } from "tui"
import { catalogRows } from "../../src/catalog/rows.ts"
import type { Row } from "../../src/catalog/rows.ts"
import type { Git } from "../../src/folders/finder.ts"
import { shortPaths } from "../../src/folders/written.ts"
import { sumUses } from "../../src/state/frecency.ts"
import type { Definitions, StateDoc } from "../../src/types.ts"
import { createHome } from "../../src/ui/home.ts"
import type { HomeOptions } from "../../src/ui/home.ts"
import type { ListResult } from "../../src/ui/list.ts"
import { CATEGORY, matchesIn } from "../support/screen.ts"

const HOME = "/Users/u"
const DIRECTORIES = ["code", "code/api", "code/beta", "code/notes"].map((name) => `${HOME}/${name}`)

const definitions: Definitions = {
  version: 1,
  presets: {
    code: {
      label: "Coding", base_dir: `${HOME}/code`,
      tabs: [
        { label: "edit", layout: { split: "columns", ratio: 0.7, first: {}, second: { split: "rows", first: {}, second: {} } } },
        { label: "run", layout: {} },
      ],
    },
    plain: { tabs: [{ layout: {} }] },
    lost: { base_dir: "/nowhere", tabs: [{ layout: {} }] },
  },
  projects: {
    api: { preset: "code", name: "The API", root: "api" },
    gone: { preset: "code", name: "Gone", root: "gone" },
  },
  project_order: ["api", "gone"],
}
const state: StateDoc = {
  version: 1,
  entries: [{ kind: "adhoc", preset_id: "plain", source_dir: `${HOME}/code/notes`, base_name: "notes" }],
  sessions: { "session:1": {
    root: `${HOME}/code/beta`, preset_id: "code",
    origin: { kind: "adhoc", preset_id: "code", source_dir: `${HOME}/code/beta`, base_name: "beta" },
  } },
}

function catalog(over: { definitions?: Definitions; state?: StateDoc; sessions?: [id: string, label: string][] } = {}): Row[] {
  const found = (path: string) => DIRECTORIES.includes(path) ? { ok: true as const, path }
    : { ok: false as const, reason: `Directory not found: ${path}` }
  return catalogRows({
    definitions: over.definitions ?? definitions, state: over.state ?? state, home: HOME, hostSessionId: "session:host", recent: [],
    frecency: sumUses([], {}),
    sessions: (over.sessions ?? [["session:1", "beta"], ["session:2", "stray"]]).map(([session_id, label]) => ({ session_id, label })),
    fs: {
      projectRoot: ({ root }) => found(`${HOME}/code/${root}`), sourceUsable: found,
      presetBaseUsable: ({ base_dir }) => DIRECTORIES.includes(base_dir!),
    },
  }).home
}

type Size = { columns: number; rows: number; background?: string }

/** Home on a screen of its own. */
function open(size: Size = { columns: 120, rows: 40 }, over: Partial<HomeOptions> = {}) {
  let result: ListResult<Row> | undefined
  const rows = catalog()
  const home = createHome({
    rows: () => rows, definitions, warning: () => [], preview: async () => "—", git: () => undefined, redraw: () => app.frame.redraw(),
    shortPath: (path) => path.replace(HOME, "~"), ...over,
  })
  home.open((value) => (result = value))
  const app = createTestApp({ view: home.view, keys: home.keys, mouse: true, ...size })
  const screen = () => app.screen().join("\n")
  /** Click on `text`, and say what the screen's result is then. */
  const click = (text: string) => {
    const at = app.find(text)
    assert.ok(at, `no ${text} in\n${screen()}`)
    app.click(at.x, at.y)
    return result
  }
  /** The highlighted row's name. */
  const marked = () =>
    app.screen().find((line) => line.includes("▌"))?.split("▌")[1]!.replace(/^\S +/u, "").replace(CATEGORY, "").split(/ {2,}/)[0]
  return { app, home, screen, click, marked, result: () => result }
}

/** Let promise callbacks run. */
const settle = () => new Promise((resolve) => setImmediate(resolve))

/** What the details say: the value of each fact, or the lines without a label under them. */
function facts(screen: string[]) {
  const found: { [label: string]: string | undefined; Session?: string; Folder?: string; Layout?: string; Git?: string } = {}
  for (const line of screen) {
    const [, label, value] = /\b(Session|Folder|Layout|Git) {2,}(\S.*)$/.exec(line) ?? []
    if (label !== undefined) found[label] ??= value!
  }
  return found
}

test("in a wide pane, home has a rail, the grouped list, the details with a picture, and a sentence for Enter", () => {
  const { app, screen } = open({ columns: 120, rows: 40 })
  const rail = app.screen().map((line) => line.slice(0, 28).trim().replace(/\s+/g, " ")).filter(Boolean)
  assert.deepEqual(rail.map((line) => line.replace(/^[^\w⌥] /u, "")), [
    "SE/SESSION/IST",
    "Sessions", "Everything 8", "Running 2", "Projects 2", "Layouts 3", "Recent 1",
    "Start from", "A folder ⌥ F", "GitHub ⌥ G", "History ⌥ M",
  ])
  const list = app.screen().slice(4, 38).map((line) => line.slice(30, 66).trim().replace(/^▌?\S +/u, "").replace(/ {2,}/g, " | "))
  assert.deepEqual(list.slice(0, 16), [
    "Running", "beta", "stray", "",
    "Projects", "api", "gone | ✕", "",
    "Layouts", "Coding | Create a new session", "lost | Create a new session ✕", "plain | Create a new session", "",
    "Recent", "notes", "",
  ])
  assert.match(screen(), /⚡ Pick a session, any session… +8 items\n/)
  const { Session, Folder, Layout, Git } = facts(app.screen())
  assert.deepEqual([Session, Folder, Layout, Git], ["beta  ● running  session:1", "~/code/beta", "Coding (code)  2 tabs, 4 panes", "—"])
  assert.match(screen(), / 1 edit {3}2 run .* beta\n/, "the picture's tabs and title")
  assert.match(screen(), /↵ +Switch to beta +tab next group +⌃ R refresh +esc close\n/)
})

test("without a rail, the shortcuts are at the top, and the chosen group is in the bar", () => {
  const { app, click } = open({ columns: 96, rows: 44 })
  assert.equal(app.screen()[1]!.trim().replace(/ {4,}/, " | "), "SE/SESSION/IST | ⌥ F folder   ⌥ G GitHub   ⌥ M history")
  assert.match(app.screen()[3]!, /^ +⚡ Pick a session, any session… +8 items$/)
  app.press("tab")
  assert.match(app.screen()[3]!, /^ +⚡ +Running +Pick a session, any session… +2 items$/)
  assert.equal(click("⌥ M")?.key, "alt+m")
})

test("Tab and Shift-Tab go through the groups; the filter stays, and the highlight goes to the first row", () => {
  const { app, marked, screen } = open()
  const counts = () => app.screen().slice(5, 10).map((line) => line.slice(5, 27).replace(/ +/g, " ").trim())
  const all = counts()
  app.type("code/")
  const seen: (string | undefined)[] = []
  for (let presses = 0; presses < 5; presses++) {
    app.press("down")
    app.press("tab")
    seen.push(marked())
  }
  assert.deepEqual(seen, ["beta", "api", "Coding", "notes", "beta"])
  assert.deepEqual(counts(), all, "the rail counts what's there, not what the filter finds")
  assert.match(screen(), /⚡ code\//)
  app.press("shift+tab")
  assert.equal(marked(), "notes")
  assert.doesNotMatch(app.screen().map((line) => line.slice(28, 66)).join("\n"), /Recent/, "a single group needs no heading")
})

test("a click on a group shows it, and one on a way to start does what its key does", () => {
  const { click, marked } = open()
  assert.equal(click("Projects"), undefined)
  assert.equal(marked(), "api")
  assert.equal(click("Everything"), undefined)
  assert.equal(marked(), "beta")
  for (const [name, key] of [["A folder", "alt+f"], ["GitHub", "alt+g"], ["History", "alt+m"]] as const) {
    assert.equal(open().click(name)?.key, key)
  }
})

test("Alt-Z, which once opened the folders, does nothing", () => {
  const { app, result, screen } = open()
  app.type("api")
  const before = screen()
  app.press("alt+z")
  assert.equal(result(), undefined)
  assert.equal(screen(), before)
})

test("a click on a way to start, and what follows a held Enter, wait for the rows as the keys do", () => {
  const github = open()
  github.home.setBusy(true)
  assert.equal(github.click("GitHub"), undefined)
  github.home.setBusy(false)
  assert.equal(github.result()?.key, "alt+g")

  const held = open()
  held.home.setBusy(true)
  held.app.press("enter")
  held.app.press("tab")
  held.click("Recent")
  held.home.setBusy(false)
  assert.equal(held.result()?.row?.name, "beta", "Enter took another row than the one that was highlighted")
})

/** Go to a row by its name, and say what the details and the footer have for it. */
function look(ui: ReturnType<typeof open>, name: string) {
  for (let presses = 0; presses < 20 && ui.marked() !== name; presses++) ui.app.press("down")
  assert.equal(ui.marked(), name)
  const screen = ui.app.screen()
  const [, enter] = /↵ +(.*?)(?: {3,}|$)/.exec(screen.join("\n"))!
  return { ...facts(screen), enter, beside: screen.map((line) => line.slice(66)).join(" ").replace(/\s+/g, " ") }
}

test("the details say what each kind of row is or would be, and the footer what Enter does", () => {
  const ui = open()
  const { enter, Session, Folder, Layout, Git } = look(ui, "api")
  assert.equal(enter, "Start The API in ~/code/api with Coding")
  assert.deepEqual([Session, Folder, Layout, Git], ["The API  api", "~/code/api", "Coding (code)  2 tabs, 4 panes", "…"])
  const base = look(ui, "Coding")
  assert.deepEqual([base.enter, base.Session, base.Folder], ["Choose a folder for Coding", "—", "~/code  or below"])
  assert.equal(look(ui, "lost").Folder, "/nowhere  Base directory missing")
  const plain = look(ui, "plain")
  assert.deepEqual([plain.Folder, plain.Layout], ["No base directory; starts at home", "plain  1 tab, 1 pane"])
  const recent = look(ui, "notes")
  assert.deepEqual([recent.enter, recent.Session, recent.Folder], ["Start notes in ~/code/notes with plain", "notes", "~/code/notes"])
  const stray = look(ui, "stray")
  assert.deepEqual([stray.enter, stray.Session, stray.Folder, stray.Layout], ["Switch to stray", "stray  ● running  session:2", "—", "—"])
  assert.match(stray.beside, /Started outside the launcher, so its layout isn't known\./)
  const { beside } = look(open(undefined, { warning: () => ["origins are unknown."] }), "stray")
  assert.match(beside, /— Its layout isn't known\./, "a guess, if the state couldn't be read")
})

test("a row that can't launch says why, in full, in place of the picture", () => {
  const ui = open({ columns: 96, rows: 40 })
  assert.match(ui.screen(), /█/)
  const { enter, Folder, Layout } = look(ui, "gone")
  assert.deepEqual([enter, Folder, Layout], ["Explain Gone", "~/code/gone", "Coding (code)  2 tabs, 4 panes"])
  assert.doesNotMatch(ui.screen(), /█/)
  assert.match(ui.app.screen().map((line) => line.slice(42)).join(" ").replace(/\s+/g, " "), /Directory not found: \/Users\/u\/code\/gone/)
})

test("a running session whose layout was removed from the definitions says so", () => {
  const { presets: { code, ...presets } } = definitions
  const less = { ...definitions, presets }
  const { screen, app } = open({ columns: 120, rows: 40 }, { definitions: less, rows: () => catalog({ definitions: less }) })
  assert.equal(facts(app.screen()).Layout, "code")
  assert.match(screen(), /Its layout isn't defined any more\./)
})

test("the worktree is asked for only for the highlighted row, and decides what Enter is said to do", async () => {
  const asked: string[] = []
  let answer!: (text: string) => void
  const ui = open(undefined, { preview: (source) => (asked.push(source), new Promise((resolve) => (answer = resolve))) })
  assert.equal(facts(ui.app.screen()).Git, "—", "a session started in its own directory has none")
  assert.deepEqual([look(ui, "api").Git, look(ui, "api").enter], ["…", "Start The API in ~/code/api with Coding"])
  answer("chosen after Enter · 2 of 3 usable")
  await settle()
  const { Git, enter } = look(ui, "api")
  assert.deepEqual([Git, enter], ["chosen after Enter · 2 of 3 usable", "Choose a worktree of The API with Coding"])
  assert.deepEqual(asked, [`${HOME}/code/api`])
})

const GLANCES: Record<string, Git> = {
  [`${HOME}/code/api`]: { kind: "container", label: "3 worktrees" }, [`${HOME}/code/beta`]: { kind: "worktree", label: "topic" },
  [`${HOME}/code/notes`]: { kind: "repository", label: "main" }, [`${HOME}/code`]: { kind: "repository", label: "base" },
}

test("rows show their folder's branch or worktrees, and a layout's keeps its words", () => {
  const { app } = open(undefined, { git: (path) => GLANCES[path] })
  const note = (name: string) => app.screen().find((line) => new RegExp(`^.{29,31}\\S +${name} `, "u").test(line))!
    .slice(28, 66).split(name)[1]!.trim()
  assert.deepEqual(["beta", "stray", "api", "gone", "Coding", "notes"].map(note),
    ["topic", "", "3 worktrees", "✕", "Create a new session", "main"])
})

test("only the folders of the rows in view are looked at", () => {
  const asked = new Set<string>()
  const entries = Array.from({ length: 60 }, (_, n) => ({ kind: "adhoc" as const, preset_id: "plain", source_dir: `${HOME}/code/notes`, base_name: `n${n}` }))
  const rows = catalog({ state: { ...state, entries } }).map((row) => row.category === "adhoc" ? { ...row, folder: `/${row.name}` } : row)
  const { app } = open({ columns: 120, rows: 30 }, { rows: () => rows, git: (path) => (asked.add(path), undefined) })
  app.press("up") // to the last one
  assert.ok(asked.has("/n59") && asked.size < 40, [...asked].join())
  assert.ok(!asked.has("/n30"))
})

test("the details have the folder's branch until Git says more, and the picture's prompt has it, too", async () => {
  let answer!: (text: string) => void
  const ui = open(undefined, { git: (path) => GLANCES[path], preview: () => new Promise((resolve) => (answer = resolve)) })
  const prompt = () => {
    const below = ui.app.screen().findIndex((line) => line.includes("❯ █"))
    return ui.app.screen()[below - 1]!.slice(66).split("█").find((part) => part.includes("~"))
  }
  assert.deepEqual([facts(ui.app.screen()).Git, prompt()], ["topic", "~/code/beta  topic"])
  assert.equal(look(ui, "notes").Git, "main")
  answer("—")
  await settle()
  assert.deepEqual([look(ui, "notes").Git, prompt()], ["main", "~/code/notes  main"])
  assert.equal(look(ui, "api").Git, "3 worktrees")
  answer("chosen after Enter · 2 of 3 usable")
  await settle()
  assert.deepEqual([look(ui, "api").Git, prompt()], ["chosen after Enter · 2 of 3 usable", "~/code/api"])
  assert.equal(look(ui, "Coding").Git, "—", "a layout has no folder yet")
})

test("a source that Git refuses is refused in the details, too, and Enter only tries it", async () => {
  const ui = open(undefined, { preview: async () => "Unavailable: Couldn't classify the Git repository" })
  look(ui, "api")
  await settle()
  const { enter, Git, beside } = look(ui, "api")
  assert.deepEqual([enter, Git], ["Try to start The API in ~/code/api with Coding", "—"])
  assert.match(beside, /— Unavailable: Couldn't classify the Git repository/)
  assert.doesNotMatch(ui.screen(), /█/)
})

test("a look-up is given up when nothing is highlighted, and made again", () => {
  const signals: AbortSignal[] = []
  const ui = open(undefined, { preview: (_source, _root, signal) => (signals.push(signal), new Promise(() => {})) })
  look(ui, "api")
  assert.deepEqual(signals.map(({ aborted }) => aborted), [false])
  ui.app.press("tab") // to Running, whose first session has none
  ui.app.type("nothing like it")
  assert.deepEqual(signals.map(({ aborted }) => aborted), [true])
  ui.app.press("ctrl+u")
  ui.app.press("tab")
  assert.equal(facts(ui.app.screen()).Git, "…")
  assert.deepEqual(signals.map(({ aborted }) => aborted), [true, false])
})

test("the filter finds names and paths, and the details' path is whole if the match is in what ~ stands for", () => {
  const { app, screen, marked } = open()
  app.type("note")
  assert.equal(marked(), "notes")
  assert.match(screen(), /1 item\n/)
  app.press("ctrl+u")
  app.type("code/be")
  assert.equal(marked(), "beta")
  assert.equal(facts(app.screen()).Folder, "~/code/beta")
  app.press("ctrl+u")
  app.type("users/")
  assert.equal(marked(), "beta")
  assert.equal(facts(app.screen()).Folder, "/Users/u/code/beta")
})

test("what the filter matched is marked: in the name in the row, in the path in the details", () => {
  const { app } = open()
  for (const [query, name, folder] of [
    ["bet", "[bet]a", "~/code/beta"], ["code be", "[be]ta", "~/[code]/beta"], ["code/", "beta", "~/[code/]beta"],
    ["sers/code/", "beta", "/U[sers]/u[/code/]beta"], [" ", "beta", "~/code/beta"],
  ] as const) {
    app.type(query)
    assert.deepEqual(matchesIn(app), { name, folder }, query)
    app.press("ctrl+u")
  }
})

test("the details shorten a path unless that hides a match, also one by way of a link or with the Finder's accents", () => {
  const show = (folder: string, query: string) => {
    const rows = catalog({ state: { ...state, sessions: { "session:1": { ...state.sessions["session:1"]!, root: folder } } } })
    const written = shortPaths({ home: HOME, definitions })
    const { app } = open(undefined, { rows: () => rows, shortPath: (path) => written(path.replace("/data/src", `${HOME}/code`)) })
    app.press("tab") // to Running
    app.type(query)
    return matchesIn(app).folder
  }
  assert.equal(show("/data/src/api", "api"), "~/code/[api]")
  assert.equal(show("/data/src/api", "src/"), "/data/[src/]api")
  assert.equal(show(`${HOME}/Cafe\u0301/re\u0301x`, "cafe/"), "~/[Caf\u00e9/]r\u00e9x")
  assert.equal(show(`${HOME}/Cafe\u0301/re\u0301x`, "ex"), "~/Caf\u00e9/r[\u00e9x]")
  assert.equal(show(`${HOME}/Cafe\u0301/re\u0301x`, "users/rex"), "/[Users]/u/Caf\u00e9[/r\u00e9x]")
})

/** Rows of each category with "api" in their names. */
function apis(): Row[] {
  const origin = (base_name: string) => ({ kind: "adhoc" as const, preset_id: "plain", source_dir: `${HOME}/code/notes`, base_name })
  const presets = { ...definitions.presets, rest: { label: "Rest API", tabs: [{ layout: {} }] } }
  return catalog({
    definitions: { ...definitions, presets }, sessions: [["session:1", "sapi"], ["session:2", "my api"]],
    state: { ...state, sessions: {}, entries: [origin("rapid"), origin("api two")] },
  })
}

test("with a filter, the titles go, and each match says its category instead; a single group has neither", () => {
  const rows = apis()
  const { app, screen } = open(undefined, { rows: () => rows })
  const list = () => app.screen().slice(4, 38).map((line) => line.slice(30, 66).trim().replace(/^▌?\S (?= )/u, "").trim().replace(/(?<=\w) {2,}.*/, ""))
    .join("\n").trim().split("\n")
  app.type("api")
  assert.deepEqual(list(), [
    "project: api", "running: my api", "running: sapi", "layout:  Rest API", "recent:  api two", "recent:  rapid",
  ])
  assert.match(screen(), /6 items\n/)
  app.press("tab")
  assert.deepEqual(list(), ["my api", "sapi"])
  app.press("shift+tab")
  app.press("shift+tab")
  assert.deepEqual(list(), ["api two", "rapid"])
  app.press("ctrl+u")
  assert.deepEqual(list(), ["rapid", "api two"])
  app.press("tab")
  app.type("  ") // which filters nothing
  assert.deepEqual(list().slice(0, 5), ["Running", "my api", "sapi", "", "Projects"])
})

test("a row's category isn't searched or marked, and is quieter than its name, also in a row that's highlighted or refused", () => {
  const { app, screen } = open()
  for (const category of ["running", "project:", "layout", "recent"]) {
    app.type(category)
    assert.match(screen(), /No matches$/m, category)
    app.press("ctrl+u")
  }
  app.type("e")
  const at = (text: string) => app.find(text) ?? assert.fail(`no ${text} in\n${screen()}`)
  const { x, y } = at("running: ")
  assert.deepEqual(Array.from("running: ", (_, n) => app.cell(x + n, y).underline), Array(9).fill(false))

  const light = (color: unknown) => [1, 3, 5].reduce((sum, from) => sum + Number.parseInt(String(color).slice(from, from + 2), 16), 0)
  for (const highlighted of ["running: ", "project: "]) {
    for (const category of ["running: ", "project: "]) { // the project can't be launched
      const { x, y } = at(category)
      const [quiet, name] = [app.cell(x, y), app.cell(x + category.length, y)]
      assert.equal(app.screen()[y]!.includes("▌"), category === highlighted)
      assert.ok(light(name.fg) - light(quiet.fg) > 60, `${category}${quiet.fg}, and its name ${name.fg}`)
      assert.ok(light(quiet.fg) - light(quiet.bg) > 60, `${category}${quiet.fg} on ${quiet.bg}`)
      const [red, green] = [1, 3].map((from) => Number.parseInt(String(quiet.fg).slice(from, from + 2), 16))
      assert.equal(red! > 1.5 * green!, category === "project: ", `${category}${quiet.fg}`)
    }
    app.press("down")
  }
})

test("each category has a colour of its own, in its title and on its rows, and none stands out more than the others", () => {
  const luminance = (color: unknown) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, at) => {
    const value = Number.parseInt(String(color).slice(1 + 2 * at, 3 + 2 * at), 16) / 255
    return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  }, 0)
  const contrast = ({ fg, bg }: { fg: unknown; bg: unknown }) => {
    const [less, more] = [luminance(fg), luminance(bg)].sort((a, b) => a - b)
    return (more! + 0.05) / (less! + 0.05)
  }
  const categories = [["Running", "running: "], ["Projects", "project: "], ["Layouts", "layout:  "], ["Recent", "recent:  "]] as const
  const rows = apis()
  for (const background of [undefined, "#000000", "#282a36", "#fbf1c7", "#ffffff"]) {
    const { app, screen } = open({ columns: 100, rows: 40, background }, { rows: () => rows }) // no rail, which has the titles, too
    const cell = (text: string, after = 0) => {
      const at = app.find(text) ?? assert.fail(`no ${text} in\n${screen()}`)
      return app.cell(at.x + after, at.y)
    }
    /** A row's category and the start of its name, once it's highlighted, or not any more. */
    const row = (word: string, highlighted: boolean) => {
      for (let presses = 0; app.screen()[app.find(word)!.y]!.includes("▌") !== highlighted; presses++) {
        assert.ok(presses < rows.length, `${word}never changes`)
        app.press("down")
      }
      const [said, name] = [cell(word), cell(word, word.length)]
      assert.ok(name.underline || contrast(said) < 0.6 * contrast(name), `${said.fg} beside ${name.fg}`) // a match has another colour
      return said
    }
    const titles = categories.map(([title]) => cell(title))
    app.type("api")
    const rest = categories.map(([, word]) => row(word, false))
    const highlighted = categories.map(([, word]) => row(word, true))
    assert.deepEqual(rest.map(({ fg }) => fg), titles.map(({ fg }) => fg))
    for (const words of [rest, highlighted]) {
      const colours = `${words.map(({ fg }) => fg)} on ${words.map(({ bg }) => bg)}`
      assert.equal(new Set(words.map(({ fg }) => fg)).size, 4, colours)
      const against = words.map(({ fg, bg }) => contrast({ fg, bg }))
      assert.ok(Math.min(...against) > 4, `${against} for ${colours}`)
      assert.ok(Math.max(...against) < 1.1 * Math.min(...against), `${against} for ${colours}`)
    }
  }
})

test("the rest of the highlighted name follows what's typed, and isn't part of it", () => {
  const { app, result } = open()
  app.type("cod")
  assert.match(app.screen()[1]!, /⚡ coding /)
  assert.equal(app.frame.cursor!.x, app.find("coding")!.x + 3)
  app.press("enter")
  assert.equal(result()?.query, "cod")
})

test("warnings are under the bar, and the Startup host's line over the footer", () => {
  const warning = ["Ignoring damaged or incompatible session state; origins are unknown.", "/state/mru.json"]
  const { app } = open({ columns: 100, rows: 40 }, { warning: () => warning, startup: { notifySocket: "/tmp/s" } })
  const lines = app.screen().map((line) => line.trim())
  const [first, second] = warning.map((line) => lines.indexOf(line))
  assert.deepEqual([first, second], [6, 7])
  assert.ok(lines.findIndex((line) => line.startsWith("Running")) > 7)
  const said = lines.indexOf("Switch closes this host if still empty. Esc keeps it.")
  assert.match(lines[said + 1]!, /^↵ +Switch to beta/)
  assert.ok(open(undefined, { startup: {} }).screen().includes("Startup host stays open."))
})

test("before the first rows are there, home counts nothing, and says that it's loading only after a while", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  let rows: Row[] = []
  const { app, home, screen } = open(undefined, { rows: () => rows })
  home.setBusy(true)
  assert.doesNotMatch(screen(), /\d|Loading|Nothing/)
  t.mock.timers.tick(300)
  assert.match(app.screen()[1]!, /Pick a session, any session… +Loading…$/)
  rows = catalog()
  home.refresh()
  home.setBusy(false)
  assert.match(screen(), /8 items\n/)
})

test("an empty home, an empty group and a filter without matches each say so", () => {
  assert.match(open({ columns: 170, rows: 40 }, { rows: () => [] }).screen(), /Nothing to show: no other session is running, and no/)
  const { app, screen, result } = open(undefined, { rows: () => catalog({ sessions: [] }) })
  app.press("tab")
  assert.match(screen(), /Nothing in Running$/m)
  app.type("x")
  assert.match(screen(), /No matches in Running$/m)
  app.press("shift+tab")
  app.type("yz")
  assert.match(screen(), /No matches$/m)
  assert.doesNotMatch(screen(), /↵/, "Enter does nothing, so nothing is said about it")
  app.press("enter")
  assert.equal(result(), undefined)
})

test("what an empty home says can be read in the smallest pane", () => {
  const { app, screen } = open({ columns: 20, rows: 10 }, { rows: () => [], startup: {} })
  const seen: string[] = []
  for (let presses = 0; presses < 12; presses++) {
    seen.push(...app.screen().slice(3, 7))
    app.press("shift+down")
  }
  const read = seen.join(" ").replace(/\s+/g, " ")
  for (const word of ["Nothing to", "running", "projects", "layouts", "defined."]) assert.ok(read.includes(word), `${word}: ${read}`)
  assert.match(screen(), /Startup host/)
})

test("a click highlights a row where it is, a second one takes it, and the wheel moves the highlight", () => {
  const rows = catalog({ sessions: Array.from({ length: 60 }, (_, n) => [`session:${n + 10}`, `run ${n + 10}`]) })
  const { app, marked, result } = open({ columns: 120, rows: 24 }, { rows: () => rows })
  const [x, y] = [40, app.screen().slice(0, 20).findLastIndex((line) => /run \d+/.test(line.slice(28, 66)))]
  const last = /run \d+/.exec(app.screen()[y]!.slice(28, 66))![0]
  assert.notEqual(marked(), last)
  app.click(x, y)
  assert.equal(marked(), last)
  assert.match(app.screen()[y]!, new RegExp(`▌.*${last}\\b`), "it moved away from under a second click")
  assert.equal(result(), undefined)
  app.click(x, y)
  assert.equal(result()?.row?.name, last)

  const wheel = (at: number, direction: "up" | "down") => {
    app.wheel(at, y, direction)
    return Number(/\d+/.exec(marked()!)![0])
  }
  const number = Number(/\d+/.exec(last)![0])
  assert.deepEqual([wheel(x, "up"), wheel(x, "up"), wheel(x, "down")], [number - 1, number - 2, number - 1])
  assert.equal(wheel(100, "down"), number - 1, "over the details, the highlight stays")
})

test("a double click takes the row that was clicked, also where the details under the list have more to say about another", () => {
  const rows = catalog({ sessions: Array.from({ length: 12 }, (_, n) => [`session:${n + 10}`, `run ${n + 10}`]) })
    .map((row, at) => ({ ...row, path: at === 11 ? `/deep${"/directory".repeat(20)}` : "/short" }))
  const { app, marked, result } = open({ columns: 50, rows: 24 }, { rows: () => rows })
  app.press("tab")
  app.press("up")
  assert.equal(marked(), "run 21")
  const { x, y } = app.find("run 20")!
  app.click(x, y)
  app.click(x, y)
  assert.equal(result()?.row?.name, "run 20")
})

// ---- Sizes --------------------------------------------------------------------

/** Text that's far too long for any pane, with a word at its end to look for. */
const long = (end: string) => `${"/a-long-directory".repeat(14)}/${end}`
const WARNING = ["Ignoring damaged or incompatible session state; origins are unknown.", long("STATE"), "A backup is saved beside it: SAVED"]

/** Rows of all kinds. The last project has a path and a reason that are too long. */
function manyRows(): Row[] {
  const sessions = Array.from({ length: 12 }, (_, n): [string, string] => [`session:0123456789abcdef0123456789abcdef-${n}`, `running ${n}`])
  const deep = { preset: "code", name: "A session with a rather long NAME", root: "deep" }
  const more = { ...definitions, projects: { ...definitions.projects, deep }, project_order: ["api", "gone", "deep"] }
  return catalog({ definitions: more, sessions })
    .map((row) => row.name === "deep" ? { ...row, path: long("FOLDER"), unavailable: `Directory not found: ${long("REASON")}` } : row)
}

const SIZES = [
  [170, 56], [170, 20], [120, 40], [112, 12], [111, 30], [96, 44], [80, 24], [76, 12],
  [75, 40], [60, 24], [40, 16], [28, 12], [20, 40], [20, 10],
] as const

test("from 170×56 down to 20×10, the highlight is in view, the list has three rows, and all there is to say can be read", () => {
  const rows = manyRows()
  const { app, marked, screen } = open({ columns: 170, rows: 56 }, {
    rows: () => rows, warning: () => WARNING, startup: { notifySocket: "/s" },
  })
  for (const [columns, height] of SIZES) {
    app.resize(columns, height)
    const size = `${columns}×${height}`
    const details = app.find("Session ")!
    const listed = app.screen().slice(details.y > app.find("▌")!.y ? 0 : details.y, details.y > app.find("▌")!.y ? details.y : undefined)
      .filter((line) => /[ ▌]\S +\S|Running|Projects/u.test(line)).length
    assert.ok(listed >= 3, `${size}: ${listed} rows\n${screen()}`)
    const seen: string[] = []
    for (const row of rows) {
      const at = marked()
      assert.ok(at !== undefined && row.name.startsWith(at.replace(/ ?….*$/, "")), `${size}: ${at}, not ${row.name}\n${screen()}`)
      if (row.name === "deep") {
        seen.push(...app.screen())
        // Each press shows one more line, so the top ones are the whole text. The last page is still on the screen.
        for (let presses = 0; presses < 120; presses++) {
          seen.push(app.screen()[details.y]!.slice(details.x).replace(/[ ↑↓]+$/, ""))
          app.press("shift+down")
        }
        seen.push(...app.screen().slice(details.y).map((line) => line.slice(details.x)))
      }
      app.press("down")
    }
    const read = seen.join("").replace(/\s/g, "") // text wraps anywhere
    for (const word of ["NAME", "FOLDER", "4panes", "REASON", "unknown.", "STATE", "SAVED", "Switchcloses", "keepsit."]) {
      assert.ok(read.includes(word), `${size}: no ${word} in\n${screen()}`)
    }
  }
})

test("at any width, a filter's matches line up, and a name has at least 18 columns or all that it has without one", () => {
  const name = "a-name-that-is-longer-than-any-of-the-lists-in-these-panes-has-room-for"
  const rows = catalog().map((row) => ["beta", "gone", "Coding", "notes"].includes(row.name) ? { ...row, name } : row)
  const { app, home, screen } = open({ columns: 170, rows: 40 }, { rows: () => rows })
  /** Where the long names begin, and how many columns they have. */
  const names = () => app.screen().flatMap((line) => {
    const [, before, shown] = /^(.{0,31}[ ▌]\S {2}(?:[a-z]+: +)?)(a-name[a-z-]*…)/u.exec(line) ?? []
    return shown === undefined ? [] : [{ x: before!.length, columns: shown.length }]
  })
  for (const columns of [...new Set(SIZES.map(([columns]) => columns)), 36, 35, 34, 33, 32]) {
    app.resize(columns, 40)
    home.setQuery("")
    const before = names()
    home.setQuery("a-name")
    const after = names()
    const said = `${columns} columns\n${screen()}`
    assert.equal(after.length, 4, said)
    assert.equal(new Set(after.map(({ x }) => x)).size, 1, said)
    after.forEach(({ columns }, at) => assert.ok(columns >= Math.min(18, before[at]!.columns), said))
    assert.equal(/running: a-name/.test(screen()), columns >= 34, said)
  }
})

test("what the pane is too small for goes in this order: the rail, the picture, the details beside the list", () => {
  const { app, screen } = open({ columns: 112, rows: 40 })
  const has = () => ({ rail: /Everything/.test(screen()), picture: /█/.test(screen()), beside: app.find("Session ")!.y <= app.find("▌")!.y })
  assert.deepEqual(has(), { rail: true, picture: true, beside: true })
  app.resize(111, 40)
  assert.deepEqual(has(), { rail: false, picture: true, beside: true })
  app.resize(76, 24)
  assert.deepEqual(has(), { rail: false, picture: true, beside: true })
  app.resize(76, 14)
  assert.deepEqual(has(), { rail: false, picture: false, beside: true })
  app.resize(75, 40)
  assert.deepEqual(has(), { rail: false, picture: false, beside: false })
})

test("the picture stays put for facts of one line or three, whichever was highlighted before", () => {
  const id = "session:0123456789abcdef0123456789abcdef0123456789-11"
  const rows = catalog().map((row) => row.name === "beta" ? { ...row, id } : row)
  const ui = open({ columns: 120, rows: 40 }, { rows: () => rows })
  const picture = (name: string) => {
    look(ui, name)
    return ui.app.screen().findIndex((line) => line.slice(66).includes("▀"))
  }
  const before = picture("api")
  assert.ok(before > 0)
  assert.match(ui.app.screen()[5]!, /Folder/, "a project's session takes one line")
  assert.equal(picture("beta"), before)
  assert.match(ui.app.screen()[6]!, /\w-11$/, "a running one's ID takes two more")
  assert.equal(picture("api"), before)
  // Where not all of the picture fits, it takes the room there is.
  ui.app.resize(120, 18)
  const low = picture("api")
  assert.ok(low > 0)
  picture("beta")
  assert.equal(picture("api"), low)
})

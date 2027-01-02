// Edit MRU, which the launcher shows as "History", in the launcher's frame: what the rail, the rows, the details and the
// footer say. The rows are the catalog's own (src/catalog/rows.ts), over a file system that is made up. What the keys do to
// the history is in app-controller.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp } from "tui"
import { catalogRows } from "../../src/catalog/rows.ts"
import type { Row } from "../../src/catalog/rows.ts"
import { sumUses } from "../../src/state/frecency.ts"
import type { Definitions, Origin } from "../../src/types.ts"
import { createHistory } from "../../src/ui/history.ts"
import type { CatalogListOptions } from "../../src/ui/home.ts"
import type { ListResult } from "../../src/ui/list.ts"
import { detailsOf, enterOf, matchesIn, railOf, readDetails, rowsOf } from "../support/screen.ts"

const HOME = "/Users/u"
const definitions: Definitions = {
  version: 1,
  presets: { code: { label: "Coding", base_dir: `${HOME}/code`, tabs: [{ label: "edit", layout: {} }, { label: "run", layout: {} }] } },
  projects: { api: { preset: "code", name: "The API", root: "api" } },
}
const adhoc = (path: string, base_name: string, preset_id = "code"): Origin =>
  ({ kind: "adhoc", preset_id, source_dir: `${HOME}/code/${path}`, base_name })
const ENTRIES: Origin[] = [
  adhoc("notes", "notes"), { kind: "project", project_id: "api" }, adhoc("api", "second api"), adhoc("gone", "gone"),
  { kind: "project", project_id: "archived" },
]

function catalog(entries = ENTRIES): Row[] {
  const found = (path: string) => path.endsWith("/gone") ? { ok: false as const, reason: `Directory not found: ${path}` } : { ok: true as const, path }
  return catalogRows({
    definitions, home: HOME, hostSessionId: "session:host", sessions: [], recent: [], frecency: sumUses([], {}),
    state: { version: 1, entries, sessions: {} },
    fs: { projectRoot: ({ root }) => found(`${HOME}/code/${root}`), sourceUsable: found, presetBaseUsable: () => true },
  }).history
}

function open(size = { columns: 120, rows: 40 }, over: Partial<CatalogListOptions> = {}) {
  let result: ListResult<Row> | undefined
  const rows = catalog()
  const history = createHistory({
    rows: () => rows, definitions, warning: () => [], preview: async () => "—", redraw: () => app.frame.redraw(),
    git: (path) => path.endsWith("/api") ? { kind: "container", label: "2 worktrees" } : { kind: "repository", label: "main" },
    shortPath: (path) => path.replace(HOME, "~"), ...over,
  })
  history.open((value) => (result = value))
  const app = createTestApp({ view: history.view, keys: history.keys, mouse: true, ...size })
  const screen = () => app.screen().map((line) => line.trimEnd()).join("\n")
  return { app, screen, result: () => result, marked: () => /▌\S +(.*?)(?: {2,}|$)/mu.exec(screen())?.[1] }
}

test("every launch is listed by recency, with its folder's branch, and the details say what it would start", () => {
  const { app, screen } = open({ columns: 150, rows: 40 })
  assert.match(railOf(app).join("\n"), /^History\n.*Launches 5$/)
  assert.match(screen(), /⚡ Filter launches +5 items\n/)
  assert.deepEqual(rowsOf(app),
    ["notes | main", "api | 2 worktrees", "second api | 2 worktrees", "gone | ✕", "archived | ✕"])
  assert.deepEqual(detailsOf(app),
    { Session: "notes", Folder: "~/code/notes", Layout: "Coding (code)  2 tabs, 2 panes", Git: "main", Kind: "Ad-hoc launch" })
  assert.match(screen(), /↵ +Start notes in ~\/code\/notes with Coding +⌃ D remove +⌃ X clear all +⌃ R refresh +esc back$/m)
  assert.match(screen(), / 1 edit {3}2 run .*notes$/m)
})

test("the details say why home doesn't show a launch, and why one can't be repeated", () => {
  const { app, screen } = open()
  app.press("down")
  assert.deepEqual([detailsOf(app).Session, detailsOf(app).Kind], ["The API  api", "Project  Hidden from home: project history is not repeated"])
  assert.equal(enterOf(app), "Start The API in ~/code/api with Coding")
  app.press("down")
  assert.equal(detailsOf(app).Kind, "Ad-hoc launch  Hidden from home: source matches a project root")
  app.press("down")
  assert.equal(detailsOf(app).why, "Directory not found: /Users/u/code/gone")
  assert.equal(enterOf(app), "Explain gone")
  assert.doesNotMatch(screen(), /█/)
})

test("without a rail, the bar says that this is the history, and everything about an entry can be read down to 20×10", () => {
  const { app, screen } = open({ columns: 96, rows: 30 })
  assert.match(app.screen()[3]!, /^ +⚡ +History +Filter launches +5 items$/)
  app.press("down")
  app.press("down")
  for (const [columns, rows] of [[80, 24], [60, 20], [20, 10]] as const) {
    app.resize(columns, rows)
    const read = readDetails(app)
    for (const word of ["secondapi", "~/code/api", "2panes", "worktrees", "Hiddenfromhome:sourcematchesaprojectroot"]) {
      assert.ok(read.includes(word), `${columns}×${rows}: no ${word} in ${read}\n${screen()}`)
    }
    for (let presses = 0; presses < 40; presses++) app.press("shift+up")
  }
})

test("the filter finds names and paths, whole names first, then matches at the starts of words, whatever was launched", () => {
  const entries = [adhoc("x", "rapid"), adhoc("notes", "my api"), { kind: "project" as const, project_id: "api" }, adhoc("apish", "other")]
  const rows = catalog(entries)
  const { app, marked } = open(undefined, { rows: () => rows })
  const names = () => rowsOf(app).map((row) => row.split(" | ")[0])
  app.type("api")
  assert.equal(marked(), "api")
  assert.deepEqual(names(), ["api", "my api", "other", "rapid"])
  app.press("ctrl+u")
  app.type("code/no")
  assert.deepEqual(names(), ["my api"])
  assert.deepEqual(matchesIn(app), { name: "my api", folder: "~/[code/no]tes" })
  app.press("ctrl+u")
  app.type("ap")
  assert.deepEqual(names(), ["my api", "api", "other", "rapid"])
  app.press("ctrl+u")
  assert.deepEqual(names(), ["rapid", "my api", "api", "other"])
  app.type("ois")
  assert.deepEqual(names(), [], "scattered letters")
})

test("Alt-F goes a word on in the filter, and doesn't open the folders as on home", () => {
  const { app, screen, result } = open()
  app.type("web api")
  app.press("ctrl+a")
  app.press("alt+f")
  app.type("x")
  assert.equal(result(), undefined)
  assert.match(screen(), /⚡ webx api /)
})

test("an empty history says so, in the field and in place of the list", () => {
  const { app, screen, result } = open(undefined, { rows: () => [] })
  assert.match(screen(), /⚡ No launch history +0 items\n/)
  assert.match(screen(), /^ +History +No launch history$/m)
  assert.doesNotMatch(screen(), /↵/)
  app.press("enter")
  assert.equal(result(), undefined)
  const filtered = open()
  filtered.app.type("nothing like it")
  assert.match(filtered.screen(), /No matches$/m)
})

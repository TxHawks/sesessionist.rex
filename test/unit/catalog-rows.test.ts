// Covers A34 (rows only), A35, A36, A37, A38, A39, A40, A41, A42, A43, the row
// data for A44, A46 and A49, and A60 (rows only).
// The file system is a fake probe.
import assert from "node:assert/strict"
import { test } from "node:test"
import { catalogRows } from "../../src/catalog/rows.ts"
import type { CatalogInput, FsProbe, Row } from "../../src/catalog/rows.ts"
import { caseFold, sanitize } from "../../src/catalog/text.ts"
import type { AdhocOrigin, Association, Origin, Preset, Project, ProjectOrigin } from "../../src/types.ts"

const HOME = "/home/u"
const HOST = "session:host"

const adhoc = (preset_id: string, source_dir: string, base_name: string): AdhocOrigin =>
  ({ kind: "adhoc", preset_id, source_dir, base_name })
const projectOrigin = (project_id: string): ProjectOrigin => ({ kind: "project", project_id })
const preset = (fields: Partial<Preset> = {}): Preset => ({ tabs: [{ layout: {} }], ...fields })
const project = (root: string, fields: Partial<Project> = {}): Project => ({ preset: "dev", name: "Configured", root, ...fields })

interface Setup {
  presets?: Record<string, Preset>
  projects?: Record<string, Project>
  order?: string[]
  running?: [id: string, label: string][]
  known?: Record<string, Association>
  entries?: Origin[]
  /** Existing directories, or symbolic links to their canonical path. */
  dirs?: (string | [link: string, target: string])[]
  worktreeSources?: string[]
}

function input(setup: Setup, asked: string[] = []): CatalogInput {
  const dirs = new Map((setup.dirs ?? []).map((dir) => typeof dir === "string" ? [dir, dir] : dir))
  const existing = (path: string) => {
    const canonical = dirs.get(path)
    return canonical === undefined
      ? { ok: false as const, reason: `Directory not found: ${path}` }
      : { ok: true as const, path: canonical }
  }
  const fs: FsProbe = {
    projectRoot: (item, base) => existing(item.root.startsWith("/") ? item.root : `${base?.base_dir ?? HOME}/${item.root}`),
    sourceUsable: existing,
    presetBaseUsable: (item) => dirs.has(item.base_dir!),
  }
  if (setup.worktreeSources) {
    fs.isWorktreeSource = (root) => {
      asked.push(root)
      return setup.worktreeSources!.includes(root)
    }
  }
  return {
    definitions: {
      version: 1, presets: setup.presets ?? {}, projects: setup.projects ?? {},
      ...(setup.order && { project_order: setup.order }),
    },
    sessions: (setup.running ?? []).map(([session_id, label]) => ({ session_id, label })),
    hostSessionId: HOST,
    state: { version: 1, entries: setup.entries ?? [], sessions: setup.known ?? {} },
    home: HOME,
    fs,
  }
}

const homeRows = (given: CatalogInput): Row[] => catalogRows(given).home
const names = (rows: Row[]) => rows.map((row) => row.name)
const only = (rows: Row[], name: string): Row => {
  const found = rows.filter((row) => row.name === name)
  assert.equal(found.length, 1, `expected one row named ${name} in ${names(rows).join(", ")}`)
  return found[0]!
}

test("home orders running sessions, projects as declared, presets by label, then launches by recency", () => {
  const rows = homeRows(input({
    presets: { z: preset({ label: "Alpha" }), a: preset({ label: "zed" }), dev: preset() },
    projects: { fe: project("/p/fe"), api: project("/p/api"), 7: project("/p/7") },
    order: ["fe", "7", "api"],
    running: [["s:2", "beta"], ["s:1", "Alpha"]],
    entries: [adhoc("dev", "/z", "Zulu"), projectOrigin("api"), adhoc("dev", "/a", "alpha launch")],
    dirs: ["/p/fe", "/p/api", "/p/7", "/z", "/a"],
  }))
  assert.deepEqual(rows.map((row) => [row.category, row.name]), [
    ["running", "Alpha"], ["running", "beta"],
    ["project", "fe"], ["project", "7"], ["project", "api"],
    ["preset", "Alpha"], ["preset", "dev"], ["preset", "zed"],
    ["adhoc", "Zulu"], ["adhoc", "alpha launch"],
  ])
  assert.deepEqual([...new Set(rows.map((row) => row.glyph.codePointAt(0)))], [0xebc8, 0xf0f8d, 0x2c96, 0xf017])
})

test("keyed projects are ordered by case-folded ID, then by code point", () => {
  const ids = ["Zulu", "beta", "Beta", "alpha", "strasz", "straße", "10", "2", "\u{f0493} blog", "\u{e5ff} home"]
  const rows = homeRows(input({ projects: Object.fromEntries(ids.map((id) => [id, project(`/p/${id}`)])) }))
  assert.deepEqual(names(rows),
    ["10", "2", "alpha", "Beta", "beta", "straße", "strasz", "Zulu", "\u{e5ff} home", "\u{f0493} blog"])
})

test("sorting folds case as Python's str.casefold does", () => {
  // Values from Python: [hex(ord(c)) for c in char.casefold()].
  const folds: [string, string][] = [
    ["\u1e9e", "ss"], ["\u00df", "ss"], ["\u03c2", "\u03c3"], ["\u0130", "i\u0307"], ["\u0131", "\u0131"], ["\u00b5", "\u03bc"],
    ["\ufb01", "fi"], ["\u0149", "\u02bcn"], ["\u0390", "\u03b9\u0308\u0301"], ["\u01c4", "\u01c6"],
    ["\u13a0", "\u13a0"], ["\uab70", "\u13a0"], ["\u13f8", "\u13f0"], // Cherokee folds to its capitals
  ]
  for (const [char, folded] of folds) assert.equal(caseFold(`A${char}`), `a${folded}`, char)

  const ids = ["zz", "Ma\u1e9e", "\u4e2d", "Mass", "Mast", "\uab70", "Ma\u00df", "masse", "\u13a0"]
  const rows = homeRows(input({ projects: Object.fromEntries(ids.map((id) => [id, project(`/p/${id}`)])) }))
  // sorted(ids, key=lambda id: (id.casefold(), id)) in Python
  assert.deepEqual(names(rows), ["Mass", "Ma\u00df", "Ma\u1e9e", "masse", "Mast", "zz", "\u13a0", "\uab70", "\u4e2d"])
})

test("presets with the same folded label are ordered by ID", () => {
  const rows = homeRows(input({ presets: { b: preset({ label: "Same" }), a: preset({ label: "same" }), C: preset({ label: "SAME" }) } }))
  assert.deepEqual(rows.map((row) => row.id), ["C", "a", "b"])
})

test("the current session is left out by ID, not by label, and hides nothing", () => {
  const rows = homeRows(input({
    presets: { dev: preset() },
    projects: { mine: project("/p/mine") },
    running: [[HOST, "work"], ["s:1", "work"]],
    known: { [HOST]: { root: "/p/mine", preset_id: "dev", origin: projectOrigin("mine") } },
    dirs: ["/p/mine"],
  }))
  assert.deepEqual(rows.map((row) => row.selection), [
    { kind: "running", session_id: "s:1" }, { kind: "project", project_id: "mine" }, { kind: "preset", preset_id: "dev" },
  ])
})

test("running rows sort by A–Z-insensitive label, and equal labels stay separate", () => {
  const rows = homeRows(input({
    running: [["s:icon2", "\u{f0493} x"], ["s:icon1", "\u{e5ff} x"], ["s:É", "État"], ["s:é", "éa"],
      ["s:twin1", "twin"], ["s:b", "beta"], ["s:twin2", "Twin"], ["s:none", ""], ["s:ctl", "a\tb\u009bc"]],
  }))
  assert.deepEqual(rows.map((row) => [row.id, row.name]), [
    ["s:ctl", "a b c"], ["s:b", "beta"], ["s:twin1", "twin"], ["s:twin2", "Twin"], ["s:É", "État"], ["s:é", "éa"],
    ["s:none", "—"], ["s:icon1", "\u{e5ff} x"], ["s:icon2", "\u{f0493} x"],
  ])
  assert.equal(new Set(rows.map((row) => row.key)).size, rows.length)
})

test("a running row shows only what is recorded for its exact ID", () => {
  const checkout = adhoc("code", "/src/atlas", "atlas")
  const direct = adhoc("code", "/srv/direct", "direct")
  const rows = homeRows(input({
    presets: { code: preset({ label: "Coding" }) },
    running: [["s:tree", "tree"], ["s:direct", "direct"], ["s:proj", "proj"], ["toString", "inherited"], ["s:new", "zulu"]],
    known: {
      "s:tree": { root: "/src/atlas/feat", preset_id: "code", origin: checkout },
      "s:direct": { root: "/srv/direct", preset_id: "code", origin: direct },
      "s:proj": { root: "/srv/harbor", preset_id: "notes", origin: projectOrigin("harbor") },
      "s:gone": { root: "/srv/ghost", preset_id: "code", origin: adhoc("code", "/srv/ghost", "zulu") },
    },
  }))
  const metadata = (name: string) => {
    const { path, folder, presetId, worktree, origin } = only(rows, name)
    assert.equal(folder, path)
    return { path, presetId, worktree, origin }
  }
  assert.deepEqual(metadata("tree"),
    { path: "/src/atlas/feat", presetId: "code", worktree: { source: "/src/atlas", root: "/src/atlas/feat" }, origin: checkout })
  assert.deepEqual(metadata("direct"), { path: "/srv/direct", presetId: "code", worktree: undefined, origin: direct })
  assert.deepEqual(metadata("proj"),
    { path: "/srv/harbor", presetId: "notes", worktree: undefined, origin: projectOrigin("harbor") })
  const unknown = { path: undefined, presetId: undefined, worktree: undefined, origin: undefined }
  assert.deepEqual(metadata("zulu"), unknown)
  assert.deepEqual(metadata("inherited"), unknown)
})

test("a project row has its resolved root, and its session's name", () => {
  const row = only(homeRows(input({
    presets: { dev: preset({ label: "Developer", base_dir: "/base" }) },
    projects: { atlas: project("link", { name: "Atlas" }) },
    dirs: [["/base/link", "/real/atlas"]],
  })), "atlas")
  assert.deepEqual(row, {
    key: "project:atlas", category: "project", glyph: "\u{f0f8d}", name: "atlas",
    id: "atlas", path: "/real/atlas", presetId: "dev", session: "Atlas",
    folder: "/real/atlas", worktree: { source: "/real/atlas" }, selection: { kind: "project", project_id: "atlas" },
  })
})

test("a project at a running session's root is hidden unless it is a worktree source", () => {
  const setup: Setup = {
    presets: { dev: preset() },
    projects: { blog: project("/p/blog"), cli: project("/alias"), bare: project("/p/bare"), docs: project("/p/docs") },
    order: ["blog", "cli", "bare", "docs"],
    running: [["s:1", "one"], ["s:2", "two"]],
    known: {
      "s:1": { root: "/p/cli", preset_id: "dev", origin: projectOrigin("cli") },
      "s:2": { root: "/p/bare", preset_id: "dev", origin: projectOrigin("bare") },
    },
    dirs: ["/p/blog", ["/alias", "/p/cli"], "/p/bare", "/p/docs"],
  }
  const projects = (rows: Row[]) => names(rows.filter((row) => row.category === "project"))
  assert.deepEqual(projects(homeRows(input(setup))), ["blog", "docs"])
  const asked: string[] = []
  assert.deepEqual(projects(homeRows(input({ ...setup, worktreeSources: ["/p/bare", "/p/docs"] }, asked))), ["blog", "bare", "docs"])
  assert.deepEqual(asked, ["/p/cli", "/p/bare"], "only a colliding root may cost a Git check")
})

test("a missing project root still matches a running root or a launch at exactly its path", () => {
  const rows = homeRows(input({
    presets: { dev: preset({ base_dir: "/gone/base" }) },
    projects: { live: project("../live"), saved: project(`${HOME}/saved`) },
    order: ["live", "saved"],
    running: [["s:1", "running"]],
    known: { "s:1": { root: "/gone/base/../live", preset_id: "dev", origin: projectOrigin("live") } },
    entries: [adhoc("dev", `${HOME}/saved`, "recent"), adhoc("dev", "/gone/live", "not normalised")],
    worktreeSources: ["/gone/base/../live"],
  }))
  assert.deepEqual(names(rows), ["running", "saved", "dev", "not normalised"])
  assert.equal(only(rows, "saved").path, `${HOME}/saved`)
})

test("a relative project root without a preset base is looked for in HOME", () => {
  const row = only(homeRows(input({ presets: { dev: preset() }, projects: { p: project("code/p") } })), "p")
  assert.equal(row.path, `${HOME}/code/p`)
  assert.equal(row.unavailable, `Directory not found: ${HOME}/code/p`)
})

test("preset rows say what Enter does and what is missing", () => {
  const rows = homeRows(input({
    presets: { a: preset({ label: "Atlas", base_dir: "/base" }), b: preset(), c: preset({ base_dir: "/gone" }) },
    dirs: ["/base"],
  }))
  const shown = rows.map(({ name, action, mark, path, presetId, id, unavailable }) => ({ name, action, mark, path, presetId, id, unavailable }))
  const common = { action: "Create a new session", unavailable: undefined }
  assert.deepEqual(shown, [
    { ...common, name: "Atlas", mark: undefined, path: "/base", presetId: "a", id: "a" },
    { ...common, name: "b", mark: undefined, path: undefined, presetId: "b", id: "b" },
    { ...common, name: "c", mark: true, path: "/gone", presetId: "c", id: "c" },
  ])
  assert.deepEqual(rows[2]!.selection, { kind: "preset", preset_id: "c" }, "a missing base doesn't refuse the preset")
})

test("an ad hoc launch at a running or project root is left off home, with the reason in Edit MRU", () => {
  const live = adhoc("dev", "/s/running", "live")
  const newest = adhoc("dev", "/s/newest", "Zulu")
  const same = adhoc("dev", "/s/project", "same as project")
  const older = adhoc("dev", "/s/older", "Alpha")
  const entries = [projectOrigin("p"), live, newest, same, older]
  const setup: Setup = {
    presets: { dev: preset() },
    projects: { p: project("/alias") },
    running: [["s:1", "one"]],
    known: {
      "s:1": { root: "/s/running", preset_id: "dev", origin: live },
      "s:gone": { root: "/s/newest", preset_id: "dev", origin: newest }, // no longer running: hides nothing
    },
    entries,
    dirs: ["/s/running", "/s/newest", "/s/older", "/s/project", ["/alias", "/s/project"]],
  }
  const { home, history } = catalogRows(input(setup))
  assert.deepEqual(names(home.filter((row) => row.category === "adhoc")), ["Zulu", "Alpha"])
  assert.deepEqual(history.map((row) => row.origin), entries)
  assert.deepEqual(history.map((row) => row.hidden), [
    "project history is not repeated", "source matches a running session root", undefined,
    "source matches a project root", undefined,
  ])
  assert.ok(home.every((row) => row.hidden === undefined))

  const choosable = catalogRows(input({ ...setup, worktreeSources: ["/s/running"] }))
  assert.deepEqual(names(choosable.home.filter((row) => row.category === "adhoc")), ["live", "Zulu", "Alpha"])
  assert.equal(only(choosable.history, "live").hidden, undefined)
})

test("an ad hoc row has its preset's ID, and none of its own", () => {
  const labelled = adhoc("dev", "/s/a", "one")
  const rows = homeRows(input({
    presets: { dev: preset({ label: "Developer" }), plain: preset() },
    entries: [labelled, adhoc("plain", "/s/a", "two")], dirs: ["/s/a"],
  }))
  assert.deepEqual(only(rows, "one"), {
    key: 'adhoc:["dev","/s/a","one"]', category: "adhoc", glyph: "\u{f017}", name: "one",
    path: "/s/a", presetId: "dev",
    folder: "/s/a", worktree: { source: "/s/a" }, selection: { kind: "adhoc", origin: labelled },
  })
  assert.equal(only(rows, "two").presetId, "plain")
})

test("unavailable rows stay on home and explain the refusal", () => {
  const rows = homeRows(input({
    presets: { dev: preset() },
    projects: { fe: project("/p/fe", { preset: "code" }), gone: project("/p/gone"), me: project("/p/me") },
    entries: [adhoc("lost", "/s/a", "no preset"), adhoc("constructor", "/s/a", "inherited"),
      adhoc("dev", "/s/link", "replaced"), adhoc("dev", "/s/gone", "deleted")],
    dirs: ["/p/fe", "/p/me", "/s/a", ["/s/link", "/elsewhere"]],
  }))
  const unavailable = (name: string, reason: string) => {
    const row = only(rows, name)
    assert.equal(row.unavailable, reason)
    assert.deepEqual(row.selection, { kind: "unavailable", name, reason })
    assert.equal(row.mark, true)
    assert.deepEqual([row.worktree, row.folder], [undefined, undefined], "an unavailable source has no worktree preview")
  }
  unavailable("fe", "Missing layout: code")
  unavailable("gone", "Directory not found: /p/gone")
  unavailable("no preset", "Missing layout: lost")
  unavailable("inherited", "Missing layout: constructor")
  unavailable("replaced", "Selected directory changed: /s/link")
  unavailable("deleted", "Directory not found: /s/gone")
  assert.equal(only(rows, "fe").path, "/p/fe")
  assert.equal(only(rows, "fe").presetId, "code")
  assert.equal(only(rows, "me").unavailable, undefined, "a missing preset affects only its own projects")
})

test("a row keeps its key when its source disappears", () => {
  const setup: Setup = { presets: { dev: preset() }, projects: { p: project("/p") }, entries: [adhoc("dev", "/a", "x")] }
  const before = homeRows(input({ ...setup, dirs: ["/p", "/a"] }))
  const after = homeRows(input(setup))
  assert.notDeepEqual(after.map((row) => row.selection), before.map((row) => row.selection))
  assert.deepEqual(after.map((row) => row.key), before.map((row) => row.key))
})

test("Edit MRU lists every entry by recency, hidden and unavailable ones included", () => {
  const entries = [adhoc("dev", HOME, "at home"), projectOrigin("atlas"), adhoc("dev", "/sources", "in sources"),
    projectOrigin("Archived"), projectOrigin("toString"), projectOrigin("broken")]
  const { history: rows } = catalogRows(input({
    presets: { dev: preset() },
    projects: { atlas: project("/atlas-link", { name: "Configured Atlas" }), broken: project("/gone") },
    running: [["s:1", "one"]],
    known: { "s:1": { root: HOME, preset_id: "dev", origin: projectOrigin("atlas") } },
    entries, dirs: [HOME, "/sources", ["/atlas-link", "/sources"]],
  }))
  assert.deepEqual(rows.map((row) => row.origin), entries)
  assert.deepEqual(rows.map((row) => [row.category, row.session, row.unavailable]), [
    ["adhoc", undefined, undefined], ["project", "Configured Atlas", undefined], ["adhoc", undefined, undefined],
    ["project", undefined, "Project no longer defined"], ["project", undefined, "Project no longer defined"],
    ["project", "Configured", "Directory not found: /gone"],
  ])
  assert.deepEqual(rows.map((row) => row.selection), [
    { kind: "adhoc", origin: entries[0] }, { kind: "history-project", origin: entries[1] }, { kind: "adhoc", origin: entries[2] },
    { kind: "unavailable", name: "Archived", reason: "Project no longer defined" },
    { kind: "unavailable", name: "toString", reason: "Project no longer defined" },
    { kind: "unavailable", name: "broken", reason: "Directory not found: /gone" },
  ])
  const archived = rows[3]!
  assert.deepEqual([archived.id, archived.path, archived.presetId], ["Archived", undefined, undefined])
  assert.ok(rows.filter((row) => row.category === "project").every((row) => row.hidden === "project history is not repeated"))
})

test("with no definitions, running sessions and history are still listed", () => {
  const { home, history } = catalogRows(input({
    running: [["s:1", "one"]], entries: [adhoc("dev", "/s", "Restore me")], dirs: ["/s"],
  }))
  assert.deepEqual(names(home), ["one", "Restore me"])
  assert.equal(history[0]!.unavailable, "Missing layout: dev")
})

test("no control character reaches a display field, and identities stay literal", () => {
  const dirty = "a\u0000\t\n\u001b[31m\u007f\u0085\u009fz"
  const clean = "a    [31m   z"
  assert.equal(sanitize(dirty), clean)
  assert.equal(sanitize("é 󰒓 ·"), "é 󰒓 ·")
  const { home, history } = catalogRows(input({
    presets: { [dirty]: preset({ label: dirty, base_dir: `/${dirty}` }) },
    projects: { [dirty]: project(`/${dirty}`, { preset: dirty, name: dirty }) },
    running: [["s:1", dirty]],
    known: { "s:1": { root: `/${dirty}/live`, preset_id: dirty, origin: projectOrigin(dirty) } },
    entries: [adhoc(dirty, `/${dirty}/ad`, dirty), adhoc(`${dirty}?`, "/x", dirty), projectOrigin(dirty)],
  }))
  for (const row of [...home, ...history]) {
    const { key, selection, origin, worktree, presetId, folder, ...display } = row
    assert.doesNotMatch(Object.values(display).join(""), /\p{Cc}/u)
    if (selection.kind === "unavailable") assert.doesNotMatch(selection.name + selection.reason, /\p{Cc}/u)
  }
  assert.deepEqual(home.find((row) => row.category === "preset")!.selection, { kind: "preset", preset_id: dirty })
  assert.ok(home.slice(0, 3).every((row) => row.presetId === dirty))
  assert.deepEqual(history[0]!.origin, adhoc(dirty, `/${dirty}/ad`, dirty))
  assert.equal(home[0]!.folder, `/${dirty}/live`)
})

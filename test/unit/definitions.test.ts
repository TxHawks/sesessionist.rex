// parseDefinitionsJson: the TypeScript shape check of the snapshot the Lua action
// sends (src/definitions.ts). Covers the snapshot side of A15 (empty catalog),
// A16 (top level, version 1), A17 (unknown fields), A18 (NUL), A20 (preset,
// nonempty tab list), A21 (tabs, layout nodes, ratio bounds), A23/A24 (list form
// with project_order vs keyed form), A26 (a missing preset is not an error) and
// A27 (error paths).
import { test } from "node:test"
import assert from "node:assert/strict"
import { parseDefinitionsJson } from "../../src/definitions.ts"

// What the Lua validator produces for a small keyed catalog.
function snapshot(): any {
  return {
    version: 1,
    presets: {
      code: {
        label: "Code",
        base_dir: "/home/me/code",
        tabs: [
          {
            label: "Editor",
            layout: { split: "columns", ratio: 0.6, first: { label: "edit" }, second: { split: "rows", first: {}, second: {} } },
          },
          { layout: {} },
        ],
      },
      notes: { tabs: [{ layout: { label: "shell" } }] },
    },
    projects: {
      api: { preset: "code", name: "API", root: "/home/me/code/api" },
      web: { preset: "code", name: "Web", root: "site" },
    },
  }
}

function parse(value: unknown) {
  return parseDefinitionsJson(JSON.stringify(value))
}

function rejects(value: unknown, message: string | RegExp) {
  const text = typeof value === "string" ? value : JSON.stringify(value)
  assert.throws(() => parseDefinitionsJson(text), (error: unknown) => {
    assert.ok(error instanceof Error)
    if (typeof message === "string") assert.equal(error.message, message)
    else assert.match(error.message, message)
    return true
  })
}

test("a keyed catalog comes back with the same content and no project_order", () => {
  const defs = parse(snapshot())
  assert.equal(defs.version, 1)
  assert.deepEqual({ ...defs.presets }, snapshot().presets)
  assert.deepEqual({ ...defs.projects }, snapshot().projects)
  assert.equal("project_order" in defs, false)
})

test("optional fields stay absent rather than becoming undefined keys", () => {
  const defs = parse(snapshot())
  const notes = defs.presets.notes!
  assert.deepEqual(Object.keys(notes), ["tabs"])
  assert.deepEqual(Object.keys(notes.tabs[0]!), ["layout"])
  const split = defs.presets.code!.tabs[0]!.layout
  assert.ok("split" in split)
  assert.deepEqual(Object.keys(split.second), ["split", "first", "second"])
})

test("the list form keeps the authored project order, even for integer-like IDs", () => {
  const value = snapshot()
  value.projects = {
    zeta: { preset: "code", name: "Zeta", root: "/z" },
    "10": { preset: "code", name: "Ten", root: "/ten" },
    Alpha: { preset: "code", name: "Alpha", root: "/a" },
  }
  value.project_order = ["zeta", "Alpha", "10"]
  const defs = parse(value)
  assert.deepEqual(defs.project_order, ["zeta", "Alpha", "10"])
  assert.equal(defs.projects["10"]!.name, "Ten")
})

test("an empty catalog may arrive with [] or {} for presets and projects", () => {
  for (const empty of [[], {}]) {
    const defs = parse({ version: 1, presets: empty, projects: empty })
    assert.deepEqual(Object.keys(defs.presets), [])
    assert.deepEqual(Object.keys(defs.projects), [])
    assert.equal(Array.isArray(defs.presets), false)
    assert.equal(Array.isArray(defs.projects), false)
  }
})

test("a layout leaf without a label may arrive as []", () => {
  const value = snapshot()
  value.presets.notes.tabs[0].layout = { split: "rows", first: [], second: { label: "log" } }
  const layout = parse(value).presets.notes!.tabs[0]!.layout
  assert.deepEqual(layout, { split: "rows", first: {}, second: { label: "log" } })
})

test("a project whose preset is missing is accepted (only its row becomes unavailable)", () => {
  const value = snapshot()
  value.projects.api.preset = "gone"
  assert.equal(parse(value).projects.api!.preset, "gone")
})

test("ID lookups never reach Object.prototype, and __proto__ is an ordinary ID", () => {
  const text = JSON.stringify(snapshot()).replace('"web":', '"__proto__":').replace('"preset":"code","name":"API"', '"preset":"toString","name":"API"')
  const defs = parseDefinitionsJson(text)
  assert.equal(defs.presets[defs.projects.api!.preset], undefined)
  assert.equal(Object.getPrototypeOf(defs.projects), null)
  assert.ok(Object.hasOwn(defs.projects, "__proto__"))
  assert.equal(defs.projects["__proto__"]!.name, "Web")
  assert.deepEqual(Object.keys(defs.projects).sort(), ["__proto__", "api"])
})

test("rejects text that isn't a JSON object", () => {
  rejects("{version: 1}", /^definitions: not valid JSON \(/)
  rejects("", /^definitions: not valid JSON \(/)
  rejects([], "definitions: expected an object")
  rejects(null, "definitions: expected an object")
  rejects("\"text\"", "definitions: expected an object")
})

test("rejects a version other than the number 1", () => {
  for (const version of [true, "1", 2, null, undefined]) {
    const value = snapshot()
    value.version = version
    rejects(value, "version: expected version 1")
  }
})

test("rejects unknown fields at every level", () => {
  const cases: Array<[(value: any) => void, string]> = [
    [(v) => (v.extra = 1), "definitions: unsupported field extra"],
    [(v) => (v.presets.code.icon = "x"), "presets.code: unsupported field icon"],
    [(v) => (v.presets.code.tabs[1].cwd = "/"), "presets.code.tabs[2]: unsupported field cwd"],
    [(v) => (v.presets.notes.tabs[0].layout.ratio = 0.5), "presets.notes.tabs[1].layout: unsupported field ratio"],
    [(v) => (v.presets.code.tabs[0].layout.second.label = "x"), "presets.code.tabs[1].layout.second: unsupported field label"],
    [(v) => (v.projects.api.id = "api"), "projects.api: unsupported field id"],
  ]
  for (const [change, message] of cases) {
    const value = snapshot()
    change(value)
    rejects(value, message)
  }
})

test("rejects presets and projects that aren't keyed objects", () => {
  const cases: Array<[(value: any) => void, string]> = [
    [(v) => delete v.presets, "presets: expected an object"],
    [(v) => (v.presets = [v.presets.code]), "presets: expected an object"],
    [(v) => (v.projects = "api"), "projects: expected an object"],
    [(v) => (v.projects = [{ preset: "code", name: "API", root: "/" }]), "projects: expected an object"],
    [(v) => (v.presets.code = []), "presets.code: expected an object"],
    [(v) => (v.projects.api = null), "projects.api: expected an object"],
    [(v) => (v.projects[""] = v.projects.api), "project ID: expected a nonempty string"],
  ]
  for (const [change, message] of cases) {
    const value = snapshot()
    change(value)
    rejects(value, message)
  }
})

test("rejects bad tab lists and layout nodes with their paths", () => {
  const cases: Array<[(value: any) => void, string]> = [
    [(v) => (v.presets.code.tabs = []), "presets.code: expected a nonempty tab list"],
    [(v) => delete v.presets.code.tabs, "presets.code.tabs: expected a list"],
    [(v) => (v.presets.code.tabs = { 1: { layout: {} } }), "presets.code.tabs: expected a list"],
    [(v) => (v.presets.code.tabs[1] = "tab"), "presets.code.tabs[2]: expected an object"],
    [(v) => delete v.presets.code.tabs[1].layout, "presets.code.tabs[2].layout: expected an object"],
    [(v) => (v.presets.code.tabs[0].layout.split = "diagonal"), "presets.code.tabs[1].layout: split must be rows or columns"],
    [(v) => (v.presets.code.tabs[0].layout.split = null), "presets.code.tabs[1].layout: split must be rows or columns"],
    [(v) => (v.presets.code.tabs[0].layout.second.first = "x"), "presets.code.tabs[1].layout.second.first: expected an object"],
    [(v) => delete v.presets.code.tabs[0].layout.second.second, "presets.code.tabs[1].layout.second.second: expected an object"],
  ]
  for (const [change, message] of cases) {
    const value = snapshot()
    change(value)
    rejects(value, message)
  }
})

test("ratio must be a number strictly between 0 and 1", () => {
  for (const ratio of [0, 1, -0.5, 1.5, "0.5", null]) {
    const value = snapshot()
    value.presets.code.tabs[0].layout.ratio = ratio
    rejects(value, "presets.code.tabs[1].layout: ratio must be strictly between 0 and 1")
  }
  const value = snapshot()
  value.presets.code.tabs[0].layout.ratio = 0.001
  assert.equal((parse(value).presets.code!.tabs[0]!.layout as { ratio?: number }).ratio, 0.001)
})

test("rejects strings that are empty, not strings, or contain NUL or lone surrogates", () => {
  const cases: Array<[(value: any) => void, string]> = [
    [(v) => (v.presets.code.label = ""), "presets.code.label: expected a nonempty string"],
    [(v) => (v.presets.code.tabs[0].label = 7), "presets.code.tabs[1].label: expected a nonempty string"],
    [(v) => (v.presets.notes.tabs[0].layout.label = false), "presets.notes.tabs[1].layout.label: expected a nonempty string"],
    [(v) => (v.presets.code.base_dir = "/home/\u0000me"), "presets.code.base_dir: contains NUL"],
    [(v) => delete v.projects.api.root, "projects.api.root: expected a nonempty string"],
    [(v) => (v.projects.api.preset = ""), "projects.api.preset: expected a nonempty string"],
    [(v) => (v.projects.web.name = ["Web"]), "projects.web.name: expected a nonempty string"],
  ]
  for (const [change, message] of cases) {
    const value = snapshot()
    change(value)
    rejects(value, message)
  }
  // JSON.stringify would escape a lone surrogate the same way; write it explicitly.
  const text = JSON.stringify(snapshot()).replace('"name":"API"', '"name":"A\\ud800PI"')
  rejects(text, "projects.api.name: invalid Unicode")
})

test("project_order must list every project exactly once", () => {
  const cases: Array<[unknown, string]> = [
    ["api", "project_order: expected a list"],
    [{ 1: "api" }, "project_order: expected a list"],
    [["api", "ghost"], "project_order[2]: unknown project ID ghost"],
    [["api", "api", "web"], "project_order[2]: duplicate project ID api"],
    [["api"], "project_order: missing project ID web"],
    [["api", 3], "project_order[2]: expected a nonempty string"],
  ]
  for (const [order, message] of cases) {
    const value = snapshot()
    value.project_order = order
    rejects(value, message)
  }
})

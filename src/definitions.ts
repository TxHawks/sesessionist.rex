// Defensive shape check of the definitions snapshot that the Lua action passes
// as `--definitions JSON`. The Lua validator (lua/sesessionist/definitions.lua,
// A15–A27) does the real validation; this only makes sure the snapshot has the
// shape of `Definitions` before the app relies on it.
//
// - Error messages are "<path>: <reason>", with paths in the Lua validator's
//   style (A27): `presets.code.tabs[1].layout.first: …`, `projects.api.root: …`.
// - Unknown fields are rejected, as in the Lua validator (A17): both halves
//   ship together, so an extra field means a bug.
// - Lua JSON encoders can't tell an empty table from an empty list, so `[]` is
//   accepted wherever the snapshot may hold an empty object: `presets`,
//   `projects` and a layout leaf without a label.
// - A missing preset is not an error here (A26: only that project's row is
//   unavailable).
// - `presets` and `projects` are null-prototype objects, so a lookup such as
//   `presets["toString"]` is undefined rather than an Object.prototype member.
//   Their key order carries no meaning (JavaScript puts integer-like keys
//   first); `project_order` is the only order.
import type { Definitions, LayoutNode, LayoutSplit, Preset, Project, Tab } from "./types.ts"

type Fields = Record<string, unknown>

function fail(where: string, why: string): never {
  throw new Error(`${where}: ${why}`)
}

function isPlainObject(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function object(value: unknown, where: string, allowed: readonly string[]): Fields {
  if (!isPlainObject(value)) fail(where, "expected an object")
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(where, `unsupported field ${key}`)
  }
  return value
}

// An empty Lua table may arrive as `[]` (see the top of this file).
function isEmptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0
}

function string(value: unknown, where: string): string {
  if (typeof value !== "string" || value === "") fail(where, "expected a nonempty string")
  if (value.includes("\0")) fail(where, "contains NUL")
  if (!value.isWellFormed()) fail(where, "invalid Unicode")
  return value
}

function optionalString(value: unknown, where: string): string | undefined {
  return value === undefined ? undefined : string(value, where)
}

function layout(value: unknown, where: string): LayoutNode {
  if (isEmptyList(value)) return {}
  if (!isPlainObject(value) || value.split === undefined) {
    const label = optionalString(object(value, where, ["label"]).label, `${where}.label`)
    return label === undefined ? {} : { label }
  }
  const fields = object(value, where, ["split", "ratio", "first", "second"])
  const split = fields.split
  if (split !== "rows" && split !== "columns") fail(where, "split must be rows or columns")
  const ratio = fields.ratio
  if (ratio !== undefined && !(typeof ratio === "number" && ratio > 0 && ratio < 1)) {
    fail(where, "ratio must be strictly between 0 and 1")
  }
  const node: LayoutSplit = {
    split,
    first: layout(fields.first, `${where}.first`),
    second: layout(fields.second, `${where}.second`),
  }
  if (ratio !== undefined) node.ratio = ratio
  return node
}

function preset(value: unknown, where: string): Preset {
  const fields = object(value, where, ["label", "base_dir", "tabs"])
  const result: Preset = { tabs: [] }
  const label = optionalString(fields.label, `${where}.label`)
  if (label !== undefined) result.label = label
  const baseDir = optionalString(fields.base_dir, `${where}.base_dir`)
  if (baseDir !== undefined) result.base_dir = baseDir
  if (!Array.isArray(fields.tabs)) fail(`${where}.tabs`, "expected a list")
  if (fields.tabs.length === 0) fail(where, "expected a nonempty tab list")
  fields.tabs.forEach((item: unknown, index) => {
    const path = `${where}.tabs[${index + 1}]`
    const tab = object(item, path, ["label", "layout"])
    const entry: Tab = { layout: layout(tab.layout, `${path}.layout`) }
    const tabLabel = optionalString(tab.label, `${path}.label`)
    if (tabLabel !== undefined) entry.label = tabLabel
    result.tabs.push(entry)
  })
  return result
}

function project(value: unknown, where: string): Project {
  const fields = object(value, where, ["preset", "name", "root"])
  return {
    preset: string(fields.preset, `${where}.preset`),
    name: string(fields.name, `${where}.name`),
    root: string(fields.root, `${where}.root`),
  }
}

function keyed<T>(value: unknown, where: string, noun: string, item: (value: unknown, where: string) => T): Record<string, T> {
  const result: Record<string, T> = Object.create(null)
  if (isEmptyList(value)) return result
  if (!isPlainObject(value)) fail(where, "expected an object")
  for (const [id, entry] of Object.entries(value)) {
    string(id, `${noun} ID`)
    result[id] = item(entry, `${where}.${id}`)
  }
  return result
}

function projectOrder(value: unknown, projects: Record<string, Project>): string[] {
  if (!Array.isArray(value)) fail("project_order", "expected a list")
  const order: string[] = []
  const seen = new Set<string>()
  value.forEach((item: unknown, index) => {
    const where = `project_order[${index + 1}]`
    const id = string(item, where)
    if (!Object.hasOwn(projects, id)) fail(where, `unknown project ID ${id}`)
    if (seen.has(id)) fail(where, `duplicate project ID ${id}`)
    seen.add(id)
    order.push(id)
  })
  for (const id of Object.keys(projects)) {
    if (!seen.has(id)) fail("project_order", `missing project ID ${id}`)
  }
  return order
}

/** Check an already parsed snapshot. Throws Error("<path>: <reason>"). */
export function validateDefinitions(value: unknown): Definitions {
  const fields = object(value, "definitions", ["version", "presets", "projects", "project_order"])
  if (fields.version !== 1) fail("version", "expected version 1")
  const presets = keyed(fields.presets, "presets", "preset", preset)
  const projects = keyed(fields.projects, "projects", "project", project)
  const result: Definitions = { version: 1, presets, projects }
  if (fields.project_order !== undefined) result.project_order = projectOrder(fields.project_order, projects)
  return result
}

/** Parse and check the `--definitions` JSON text. Throws Error("<path>: <reason>"). */
export function parseDefinitionsJson(text: string): Definitions {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    fail("definitions", `not valid JSON (${error instanceof Error ? error.message : String(error)})`)
  }
  return validateDefinitions(value)
}

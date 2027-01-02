// Home and Edit MRU rows, built from the definitions, the running sessions and
// the state document. Pure: the file system is asked only
// through `FsProbe`, and nothing here runs Git.
//
// Every display field (`glyph` … `hidden`) is already sanitised. `folder`, `worktree`,
// `selection` and `origin` hold the literal identities; never use display text as one.
import { isAbsolute } from "node:path"
import type {
  AdhocOrigin, Association, Definitions, Origin, Preset, Project, ProjectOrigin, RunningSession, StateDoc,
} from "../types.ts"
import { foldCase } from "../launch/fields.ts"
import type { Frecency } from "../state/frecency.ts"
import { compareCodePoints, sanitize } from "./text.ts"

export type Category = "running" | "project" | "preset" | "adhoc"

export type Selection =
  | { kind: "running"; session_id: string }
  | { kind: "project"; project_id: string }
  | { kind: "preset"; preset_id: string }
  | { kind: "adhoc"; origin: AdhocOrigin }
  | { kind: "history-project"; origin: ProjectOrigin }    // Edit MRU only
  | { kind: "unavailable"; name: string; reason: string } // display text for the error screen

/** Where to ask Git for worktrees, and the one a session runs in. */
export interface WorktreeSource { source: string; root?: string }

export interface Row {
  /** Unique in its list, and the same after a refresh even if availability changed. */
  key: string
  /** On home, it's in the title over the rows, or with a filter, before each name. Shown, never searched. */
  category: Category
  glyph: string
  name: string
  /** Help copy after the name. Shown, never searched. */
  action?: string
  /** Draw a red ✕ after the name and action (unavailable row, or a preset's missing base). */
  mark?: boolean
  /** Full path. Absent when unknown: the details show `—`. */
  path?: string
  /** The directory that `path` shows, literal, to look at. Absent for a preset's base, and if the row can't be launched. */
  folder?: string
  /** The layout's ID, literal: look its label and tabs up in the definitions, which may not have it. Absent when unknown. */
  presetId?: string
  /** The session's name, if that isn't `name`: a project's. */
  session?: string
  /** What to ask Git about, lazily and for the highlighted row only. Absent: nothing is asked.
   *  With `root`, describe that session root as a checkout of `source`; otherwise preview `source`. */
  worktree?: WorktreeSource
  /** Absent for ad hoc rows, which have none. */
  id?: string
  unavailable?: string
  /** Edit MRU only: why home doesn't show this entry. */
  hidden?: string
  /** How much and how lately it was used (src/state/frecency.ts). It only orders what a filter finds. Absent: as 0. */
  frecency?: number
  selection: Selection
  /** Edit MRU: the entry itself (for removal). Running: the known launch origin (promoted on a switch). */
  origin?: Origin
}

export interface FsProbe {
  projectRoot(project: Project, preset: Preset | undefined): { ok: true; path: string } | { ok: false; reason: string }
  /** `path` is the canonical path; a source that no longer is its own canonical path has changed. */
  sourceUsable(path: string): { ok: true; path: string } | { ok: false; reason: string }
  /** Asked only for presets with a `base_dir`. */
  presetBaseUsable(preset: Preset): boolean
  /** Whether Enter on this source would offer a choice of checkouts. Asked only for a usable
   *  source that equals a running session's root, the one eager Git check. Default false. */
  isWorktreeSource?(root: string): boolean
}

export interface CatalogInput {
  definitions: Definitions
  sessions: RunningSession[]
  hostSessionId: string
  /** The IDs of the sessions that the user arrived in, the last one first (src/state/uses.ts). */
  recent: string[]
  frecency: Frecency
  state: StateDoc
  home: string
  fs: FsProbe
}

// Escapes, because the private-use glyphs are invisible in many editors.
export const GLYPHS: Record<Category, string> = {
  running: "●",
  project: "\u{f07b}",
  preset: "\u{f009}",
  adhoc: "\u{f017}",
}
/** Of a row that can't be launched, in any category. */
const UNAVAILABLE = "○"

/**
 * Home and Edit MRU with no query, from one pass over the file system, so that both show the same snapshot. Home has the
 * running sessions by recency, projects, presets, then ad hoc launches by recency; Edit MRU every entry by recency, with
 * the reason if home hides it.
 */
export function catalogRows(input: CatalogInput): { home: Row[]; history: Row[] } {
  const { definitions, state, fs } = input
  const associations = new Map<string, Association>()
  for (const { session_id } of input.sessions) {
    // The host's root hides nothing: only sessions listed on home count.
    if (session_id !== input.hostSessionId && Object.hasOwn(state.sessions, session_id)) {
      associations.set(session_id, state.sessions[session_id]!)
    }
  }
  const runningRoots = new Set([...associations.values()].map(({ root }) => root))
  const collides = (row: Row, source: string) =>
    runningRoots.has(source) && !(row.unavailable === undefined && (fs.isWorktreeSource?.(source) ?? false))

  const home = runningRows(input, associations)

  const projects = new Map<string, Row>()
  const projectRoots = new Set<string>()
  for (const id of projectOrder(definitions)) {
    const { row, root } = projectRow(id, input)
    projects.set(id, row)
    projectRoots.add(root)
    if (!collides(row, root)) home.push(row)
  }

  home.push(...presetRows(input))

  const history: Row[] = []
  for (const entry of state.entries) {
    if (entry.kind === "project") {
      history.push(projectHistoryRow(entry, projects.get(entry.project_id), input))
      continue
    }
    const row = adhocRow(entry, input)
    let hidden: string | undefined
    if (collides(row, entry.source_dir)) hidden = "source matches a running session root"
    else if (projectRoots.has(entry.source_dir)) hidden = "source matches a project root"
    else home.push(row)
    history.push({ ...row, origin: entry, ...(hidden !== undefined && { hidden }) })
  }
  return { home, history }
}

/** The last used first. Those that were never recorded follow, by name. */
function runningRows({ sessions, hostSessionId, recent, frecency }: CatalogInput, associations: Map<string, Association>): Row[] {
  const places = new Map(recent.map((id, place) => [id, place]))
  const place = (id: string) => places.get(id) ?? recent.length
  return sessions
    .filter(({ session_id }) => session_id !== hostSessionId)
    .map(({ session_id, label }) => ({ session_id, name: sanitize(label) || "—" }))
    .sort((a, b) => place(a.session_id) - place(b.session_id) || compareCodePoints(foldCase(a.name), foldCase(b.name)))
    .map(({ session_id, name }): Row => {
      const row: Row = {
        key: `running:${session_id}`, category: "running", glyph: GLYPHS.running, name,
        id: sanitize(session_id), selection: { kind: "running", session_id }, frecency: frecency.session(session_id),
      }
      const known = associations.get(session_id)
      if (known) {
        const { root, preset_id, origin } = known
        row.path = sanitize(root)
        row.folder = root
        row.presetId = preset_id
        row.origin = origin
        if (origin.kind === "adhoc" && origin.source_dir !== root) row.worktree = { source: origin.source_dir, root }
      }
      return row
    })
}

function projectOrder({ projects, project_order }: Definitions): string[] {
  return project_order ?? sortedBy(Object.keys(projects), (id) => id)
}

function sortedBy(ids: string[], label: (id: string) => string): string[] {
  return ids.sort((a, b) => compareCodePoints(foldCase(label(a)), foldCase(label(b))) || compareCodePoints(a, b))
}

function projectRow(id: string, { definitions, home, fs, frecency }: CatalogInput): { row: Row; root: string } {
  const project = definitions.projects[id]!
  const preset = findPreset(definitions, project.preset)
  const found = fs.projectRoot(project, preset)
  const root = found.ok ? found.path : attemptedRoot(project, preset, home)
  const row = launchRow({
    key: `project:${id}`, category: "project", name: id, id,
    source: root, presetId: project.preset, session: project.name,
    selection: { kind: "project", project_id: id }, frecency: frecency.origin({ kind: "project", project_id: id }),
    reason: preset ? (found.ok ? undefined : found.reason) : `Missing layout: ${project.preset}`,
  })
  return { row, root }
}

/**
 * The path a failed project root was looked for at. It is still shown, and still
 * matches a running root or a launch at exactly that path. Never normalised: `..`
 * can't be resolved through a directory that isn't there. (`~` was expanded by
 * the definitions snapshot.)
 */
function attemptedRoot({ root }: Project, preset: Preset | undefined, home: string): string {
  if (isAbsolute(root) || !preset) return root
  const base = preset.base_dir ?? home
  return base.endsWith("/") ? base + root : `${base}/${root}`
}

function presetRows({ definitions, fs, frecency }: CatalogInput): Row[] {
  const { presets } = definitions
  return sortedBy(Object.keys(presets), (id) => presets[id]!.label ?? id).map((id): Row => {
    const preset = presets[id]!
    const row: Row = {
      key: `preset:${id}`, category: "preset", glyph: GLYPHS.preset, name: sanitize(preset.label ?? id),
      action: "Create a new session", presetId: id, id: sanitize(id), selection: { kind: "preset", preset_id: id },
      frecency: frecency.layout(id),
    }
    if (preset.base_dir !== undefined) {
      row.path = sanitize(preset.base_dir)
      if (!fs.presetBaseUsable(preset)) row.mark = true
    }
    return row
  })
}

function adhocRow(origin: AdhocOrigin, { definitions, fs, frecency }: CatalogInput): Row {
  const { preset_id, source_dir, base_name } = origin
  return launchRow({
    key: `adhoc:${JSON.stringify([preset_id, source_dir, base_name])}`, category: "adhoc", name: base_name,
    source: source_dir, presetId: preset_id, selection: { kind: "adhoc", origin },
    frecency: frecency.origin(origin),
    reason: findPreset(definitions, preset_id) ? changedSource(source_dir, fs) : `Missing layout: ${preset_id}`,
  })
}

/** Why a saved canonical source can't be used, without following it to a substitute. */
function changedSource(source: string, fs: FsProbe): string | undefined {
  const found = fs.sourceUsable(source)
  if (!found.ok) return found.reason
  return found.path === source ? undefined : `Selected directory changed: ${source}`
}

function projectHistoryRow(origin: ProjectOrigin, current: Row | undefined, { frecency }: CatalogInput): Row {
  const id = origin.project_id
  const row = current ?? launchRow({
    key: `project:${id}`, category: "project", name: id, id,
    selection: { kind: "project", project_id: id }, frecency: frecency.origin(origin), reason: "Project no longer defined",
  })
  return {
    ...row,
    selection: row.selection.kind === "unavailable" ? row.selection : { kind: "history-project", origin },
    origin,
    hidden: "project history is not repeated",
  }
}

/** A row that launches from a source directory, or explains why it can't. */
function launchRow(fields: {
  key: string; category: "project" | "adhoc"; name: string; id?: string; source?: string; presetId?: string; session?: string
  selection: Selection; frecency: number; reason: string | undefined
}): Row {
  const name = sanitize(fields.name)
  const row: Row = {
    key: fields.key, category: fields.category, glyph: GLYPHS[fields.category], name, selection: fields.selection,
    frecency: fields.frecency,
  }
  if (fields.source !== undefined) row.path = sanitize(fields.source)
  if (fields.presetId !== undefined) row.presetId = fields.presetId
  if (fields.session !== undefined) row.session = sanitize(fields.session)
  if (fields.id !== undefined) row.id = sanitize(fields.id)
  if (fields.reason !== undefined) {
    const reason = sanitize(fields.reason)
    row.glyph = UNAVAILABLE
    row.mark = true
    row.unavailable = reason
    row.selection = { kind: "unavailable", name, reason }
  } else if (fields.source !== undefined) {
    row.folder = fields.source
    row.worktree = { source: fields.source }
  }
  return row
}

function findPreset({ presets }: Definitions, id: string): Preset | undefined {
  return Object.hasOwn(presets, id) ? presets[id] : undefined
}

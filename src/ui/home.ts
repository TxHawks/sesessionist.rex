// The home screen, in the launcher's frame, and what Edit MRU's list of the same rows shares with it.
import { matchesShortcut } from "tui"
import { matchFilter, trimSpaces } from "../catalog/filter.ts"
import { rankRows } from "../catalog/rank.ts"
import { GLYPHS } from "../catalog/rows.ts"
import type { Category, Row } from "../catalog/rows.ts"
import { sanitize } from "../catalog/text.ts"
import type { Git } from "../folders/finder.ts"
import type { Definitions, Preset } from "../types.ts"
import { enterMeans } from "../worktrees/discover.ts"
import { markMatches, plural } from "./draw.ts"
import type { Ink, RowInk, Span } from "./draw.ts"
import type { Details, Section } from "./frame.ts"
import { createList } from "./list.ts"
import type { ListScreen, ListSurroundings, ListView } from "./list.ts"
import { createWorktreeLine, outcome, pathInk, restOf, verb, word } from "./outcome.ts"
import type { WorktreePreview } from "./outcome.ts"

export interface CatalogListOptions {
  /** All rows of the current snapshot. Call the list's refresh() after they change. */
  rows: () => Row[]
  /** The state warning, if any. */
  warning: () => string[]
  /** For the tabs of a row's layout. */
  definitions: Definitions
  preview: WorktreePreview
  /** What a folder's files say about Git (src/folders/finder.ts). It's asked about the rows in view, with every frame. */
  git: (folder: string) => Git | undefined
  /** A path the way the user writes it: `~/code/api`. */
  shortPath: (path: string) => string
  redraw: () => void
}

export interface HomeOptions extends CatalogListOptions {
  /** Whether the Startup command opened the launcher, and can hear of a switch. */
  startup?: { notifySocket?: string }
}

// ---- Home ---------------------------------------------------------------------

/** `kind` is what each of its rows is called, in the same width. */
type Group = { category?: Category; name: string; kind?: string; icon: string }

/** The groups of the list, as the rail has them. The first one is all of them. */
const GROUPS: readonly Group[] = [
  { name: "Everything", icon: "\u{f0ca}" },
  { category: "running", name: "Running", kind: "running: ", icon: GLYPHS.running },
  { category: "project", name: "Projects", kind: "project: ", icon: GLYPHS.project },
  { category: "preset", name: "Layouts", kind: "layout:  ", icon: GLYPHS.preset },
  { category: "adhoc", name: "Recent", kind: "recent:  ", icon: GLYPHS.adhoc },
]
const WAYS = [
  { keys: "alt+f", name: "A folder", short: "folder", icon: "\u{f07c}" },
  { keys: "alt+g", name: "GitHub", icon: "\u{f09b}" },
  { keys: "alt+m", name: "History", short: "history", icon: "\u{f1da}" },
]

export function createHome(options: HomeOptions): ListScreen<Row> {
  const { startup } = options
  const look = createCatalogLook(options)
  let group = GROUPS[0]!
  const inGroup = ({ category }: Group) => options.rows().filter((row) => category === undefined || row.category === category)

  const groupOf = (row: Row) => GROUPS.find(({ category }) => category === row.category)!
  const filtered = () => trimSpaces(list.query) !== ""

  function choose(next: Group) {
    group = next
    list.setQuery(list.query) // the filter stays, and the highlight goes to the first row
  }

  const rail = ({ press }: ListView<Row>, known: boolean): Section[] => [
    { heading: "Sessions", entries: GROUPS.map((entry) => ({
      icon: { text: entry.icon, tone: entry.category === "running" ? "live" : entry === group ? "hot" : "dim" },
      name: entry.name, count: known ? inGroup(entry).length : undefined,
      chosen: entry === group, press: () => choose(entry),
    })) },
    { heading: "Start from", entries: WAYS.map((way) => ({
      ...way, icon: { text: way.icon, tone: "dim" }, press: () => press(way.keys),
    })) },
  ]

  const list: ListScreen<Row> = createList<Row>({
    ghost: () => "Pick a session, any session…",
    rows: (query) => rankRows(inGroup(group), query, { grouped: true }),
    rowKey: (row) => row.key,
    shortcuts: ["escape", "ctrl+r", ...WAYS.map(({ keys }) => keys)],
    empty() {
      if (options.rows().length === 0) {
        return "Nothing to show: no other session is running, and no projects or layouts are defined."
      }
      if (group.category === undefined) return "No matches"
      return list.query === "" ? `Nothing in ${group.name}` : `No matches in ${group.name}`
    },
    onKey(key) {
      const by = matchesShortcut(key, "tab") ? 1 : matchesShortcut(key, "shift+tab") ? -1 : 0
      if (by === 0) return false
      choose(GROUPS[(GROUPS.indexOf(group) + by + GROUPS.length) % GROUPS.length]!)
      return true
    },
    frame: {
      // A filter's matches are in one order across the groups, so each row says its own. A single group needs neither.
      row: (row, query) => ({
        ...look.row(row, query),
        kind: group.category === undefined && filtered() ? { text: groupOf(row).kind!, tone: row.category } : undefined,
      }),
      heading: (row) => group.category === undefined && !filtered() ? groupOf(row).name : undefined,
      headingTone: ({ category }) => category,
      around(view) {
        const known = options.rows().length > 0 || !view.busy
        return {
          ...look.about(view),
          rail: rail(view, known),
          chosen: group.category && group.name,
          note: known ? [{ text: plural(view.rows.length, "item"), tone: "faint" }] : [],
          remark: startup && (startup.notifySocket === undefined ? "Startup host stays open."
            : "Switch closes this host if still empty. Esc keeps it."),
          hints: [
            { keys: "tab", does: "next group", keep: 2 }, { keys: "ctrl+r", does: "refresh", keep: 1 },
            { keys: "escape", does: "close", keep: 3 },
          ],
        }
      },
    },
    onOpen: look.onOpen,
    onClose: look.onClose,
  })
  return list
}

const presetOf = ({ presetId }: Row, { presets }: Definitions): Preset | undefined =>
  presetId !== undefined && Object.hasOwn(presets, presetId) ? presets[presetId] : undefined

function rowInk(row: Row, query: string, glance: Git | undefined): RowInk {
  const refused = row.unavailable !== undefined
  const note: Span | undefined = row.action !== undefined ? { text: row.action, tone: "dim" } : glance && { text: glance.label, tone: "branch" }
  return {
    icon: { text: row.glyph, tone: row.category === "running" ? "live" : "dim" },
    name: markMatches<Span>([{ text: row.name }], matchFilter(query, row.name, row.path)?.inName),
    note: note === undefined ? [] : [note],
    mark: row.mark ? { text: "✕", tone: "wrong" } : undefined, refused,
  }
}

/** The highlighted row, and what's known about it. */
interface Known {
  row: Row
  query: string
  /** The worktree's description, or … or —. */
  git: string
  /** What its folder's files say. */
  glance: Git | undefined
  /** Undefined if its layout is unknown, or isn't defined any more. */
  preset: Preset | undefined
  /** The state couldn't be read, so nobody knows which sessions a launcher started. */
  unsure: boolean
  shortPath: (path: string) => string
}

/** What you'd get, or have: the session, its folder, its layout, and what Git knows of the folder. */
function details(known: Known): Details {
  const { row, git, glance, preset, shortPath } = known
  const { category, presetId, folder } = row
  const refusal = row.unavailable ?? (enterMeans(git) === "refused" ? git : undefined)
  const unknown = known.unsure ? "Its layout isn't known." : "Started outside the launcher, so its layout isn't known."
  return outcome({
    session: category === "preset" ? undefined : row.session ?? row.name, id: row.id, running: category === "running",
    folder: folderInk(known), presetId, preset,
    facts: [{ label: "Git", ink: refusal === undefined ? gitInk(git, glance) : [] }],
    path: row.path && shortPath(folder ?? row.path), branch: glance?.kind === "container" ? undefined : glance?.label,
    why: refusal !== undefined ? [{ text: refusal, tone: "wrong" }] : presetId === undefined ? [{ text: unknown, tone: "faint" }] : undefined,
  })
}

/** What Git says, or as long as that's nothing, what the folder's files do. */
function gitInk(git: string, glance: Git | undefined): Ink {
  if (enterMeans(git) === "choice") return [{ text: git, tone: "dim" }] // no branch yet
  if (git !== "…" && git !== "—") return [{ text: git, tone: "branch" }]
  if (glance?.label) return [{ text: glance.label, tone: "branch" }]
  return git === "…" ? [{ text: git, tone: "dim" }] : []
}

/** The folder, or for a layout the one to choose from, with what the filter matched. */
function folderInk({ row, query, shortPath }: Known): Ink {
  const { path, folder = path, category, mark } = row
  if (!path) return category === "preset" ? [{ text: "No base directory; starts at home", tone: "dim" }] : []
  const ink = pathInk(path, shortPath(folder!), matchFilter(query, row.name, path)?.inPath)
  if (category !== "preset") return ink
  return [...ink, mark ? { text: "  Base directory missing", tone: "wrong" } : { text: "  or below", tone: "faint" }]
}

/** What Enter does. */
function sentence({ row, git, preset, shortPath }: Known): Ink {
  const name: Span = { text: row.session ?? row.name, bold: true }
  if (row.unavailable !== undefined) return [verb("Explain "), name]
  if (row.category === "running") return [verb("Switch"), word("to"), name]
  if (row.category === "preset") return [verb("Choose a folder"), word("for"), name]
  const layout = [word("with"), { text: sanitize(preset?.label ?? row.presetId ?? "") }]
  const enter = enterMeans(git)
  if (enter === "choice") return [verb("Choose a worktree"), word("of"), name, ...layout]
  // A refusal can be out of date: Enter checks again.
  const start = verb(enter === "refused" ? "Try to start " : "Start ")
  return [start, name, word("in"), { text: shortPath(row.folder ?? row.path ?? ""), path: true }, ...layout]
}

/** What home's list and Edit MRU's have in common: how a row looks, and what's said about the highlighted one. */
export function createCatalogLook({ definitions, git, preview, redraw, shortPath, warning }: CatalogListOptions) {
  const worktree = createWorktreeLine(preview, redraw)
  const glance = ({ folder }: Row) => folder === undefined ? undefined : git(folder)
  return {
    row: (row: Row, query: string) => rowInk(row, query, glance(row)),
    about({ row, query }: ListView<Row>): Pick<ListSurroundings, "rest" | "notices" | "details" | "enter"> {
      const text = worktree.text(row?.worktree)
      const notices = warning()
      const known = row && {
        row, query, git: text, glance: glance(row), preset: presetOf(row, definitions), unsure: notices.length > 0, shortPath,
      }
      return {
        rest: row && restOf(row.name, query),
        notices: notices.map((text) => [{ text, tone: "wrong" }]),
        details: known && details(known),
        enter: known && sentence(known),
      }
    },
    onOpen: worktree.resume,
    onClose: worktree.stop,
  }
}

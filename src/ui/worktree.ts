// The worktree chooser: a source's registered checkouts, creation, and what Enter does on each.
import type { AppApi, Screen } from "../app/api.ts"
import { stepBack } from "../app/steps.ts"
import { matchFilter } from "../catalog/filter.ts"
import type { ChooserRow } from "../worktrees/choices.ts"
import { ON_BRANCH } from "../worktrees/discover.ts"
import { BACK, viewDraft } from "./draft.ts"
import type { Back, Draft, Step } from "./draft.ts"
import { ICONS, markMatches, plural } from "./draw.ts"
import type { Ink, RowInk, Span } from "./draw.ts"
import type { Details } from "./frame.ts"
import { createList } from "./list.ts"
import { restOf, verb, word } from "./outcome.ts"

/**
 * Its result is the chosen row, or where to go back to. Typing keeps the rows whose text matches, in their order.
 * Shown again, it lists all rows and highlights the last checkout chosen, or else the one it opened with.
 */
export function createWorktreeChooser(app: AppApi, draft: Draft, { rows, summary }: {
  rows: readonly ChooserRow[]; summary: string // from chooserRows
}): Screen<ChooserRow | Back> {
  const view = viewDraft(app, draft)
  const key = (row: ChooserRow) => String(rows.indexOf(row)) // several rows can show the same text
  const steps: readonly Step[] = [...draft.asked ?? [], "worktree"]
  // It says how many can be used, which is worth a line only if some can't.
  const allUsable = rows.some(({ kind }) => kind === "checkout") && rows.every(({ unavailable }) => unavailable === undefined)

  function details(row: ChooserRow, query: string): Details {
    if (row.kind !== "checkout") {
      const session = row.kind === "create" ? "" : row.sessionName
      return view.details({ session, facts: [{ label: "Git", ink: [{ text: noteOf(row), tone: "dim" }] }] })
    }
    const { runningSessionId: runs, branch, commit, unavailable, snapshot } = row
    const found = matched(row, query)
    const before = wordsBefore(row)
    const git = markMatches<Span>([{ text: row.state.slice(0, before), tone: "dim" }, { text: row.state.slice(before), tone: "branch" }], found?.state)
    return view.details({
      ...(runs === undefined ? { session: row.sessionName } : view.runningSession(runs)),
      folder: snapshot?.target ?? row.target, found: found?.target, branch,
      facts: [{ label: "Git", ink: [...git, { text: commit ? ` at ${commit}` : "", tone: "dim" }] }],
      ...(unavailable !== undefined && { why: [{ text: row.status, tone: "wrong" }] }),
    })
  }

  function sentence(row: ChooserRow): Ink {
    const name: Span = { text: view.baseName, bold: true }
    if (row.kind === "create") return [verb("Choose a branch"), word("for"), name]
    if (row.kind === "open-directly") return [verb("Start "), name, ...view.inFolder(), ...view.withLayout()]
    if (row.unavailable !== undefined) return [verb("Explain "), { text: row.leaf, bold: true }]
    if (row.runningSessionId !== undefined) return view.switchTo(row.runningSessionId)
    const where: Ink = row.branch === undefined ? [word("in"), { text: row.leaf, bold: true }]
      : [word("on"), { text: row.branch, tone: "branch", bold: true }]
    return [verb("Start "), name, ...where, ...view.withLayout()]
  }

  const list = createList<ChooserRow>({
    ghost: () => "Which worktree?",
    rows: (query) => rows.filter((row) => matched(row, query) !== undefined),
    rowKey: key,
    gapBetween: (above, below) => above.kind === "checkout" && below.kind !== "checkout",
    shortcuts: ["escape"],
    frame: {
      row: rowInk,
      around: ({ row, rows: shown, query, press }) => ({
        rail: view.rail("worktree", press, row?.kind === "checkout" ? [{ text: row.leaf, tone: "branch" }] : undefined),
        note: [{ text: plural(shown.length, "item"), tone: "faint" }],
        rest: row && restOf(row.leaf, query),
        notices: allUsable ? [] : [[{ text: summary, tone: "soft" }]],
        details: row && details(row, query),
        enter: row && sentence(row),
        hints: BACK,
      }),
    },
  })
  let last = rows.find((row) => row.selected)
  return {
    keys: list.keys,
    view: list.view,
    close: list.close,
    open(done) {
      list.setQuery("", last && key(last))
      list.open((result) => {
        if (result.row?.kind === "checkout") last = result.row
        done(result.key === "enter" ? result.row! : stepBack(steps, "worktree", result.key))
      })
    },
  }
}

/** What a filter matched, as offsets in a row's texts. */
interface Matched { leaf?: Set<number>; target?: Set<number>; state?: Set<number> }

/**
 * Where the filter matched, or undefined if it doesn't: in a checkout's path and name, else in its Git state, else in what
 * Enter does. All of it has to be in one of them. The last one isn't marked, because the screen only has it in other words.
 */
function matched(row: ChooserRow, query: string): Matched | undefined {
  const place = matchFilter(query, row.leaf, row.kind === "checkout" ? row.target : undefined)
  if (place !== undefined) return { leaf: place.inName, target: place.inPath }
  if (row.kind !== "checkout") return undefined
  const state = matchFilter(query, row.state)
  if (state !== undefined) return { state: state.inName }
  // Without the reason: it can have the whole path, and any folder's name in that would find the row.
  const does = matchFilter(query, row.unavailable === undefined ? row.label : "Unavailable")
  return does === undefined ? undefined : {}
}

/** Beside a checkout is its branch, and beside another row a few words about it. */
const noteOf = ({ kind, branch, state }: ChooserRow): string => kind === "create" ? "from a branch" : branch ?? state

/** How long the word before the branch's name is in a checkout's state: "branch main". */
const wordsBefore = ({ branch }: ChooserRow): number => branch === undefined ? 0 : ON_BRANCH.length

function rowInk(row: ChooserRow, query: string): RowInk {
  const found = matched(row, query)
  if (row.kind !== "checkout") {
    const icon: Span = row.kind === "create" ? { text: ICONS.plus, tone: "hot" } : { text: ICONS.folder, tone: "dim" }
    return { icon, name: markMatches<Span>([{ text: row.leaf }], found?.leaf), note: [{ text: noteOf(row), tone: "dim" }] }
  }
  const hits = new Set([...found?.state ?? new Set<number>()].map((at) => at - wordsBefore(row)))
  return checkoutInk(row.leaf, found?.leaf, markMatches<Span>([{ text: noteOf(row), tone: "branch" }], hits),
    { runs: row.runningSessionId !== undefined, refused: row.unavailable !== undefined })
}

/**
 * The row of a checkout, or of a branch in the list of those: a session `runs` there, or it's `refused`, or the checkout
 * `isNew`, as Enter would create it.
 */
export const checkoutInk = (name: string, hits: ReadonlySet<number> | undefined, note: Ink,
                            { runs, refused, isNew = false }: { runs: boolean; refused: boolean; isNew?: boolean }): RowInk => ({
  icon: runs ? { text: "●", tone: "live" } : refused ? { text: "○" } : isNew ? { text: ICONS.branch, tone: "branch" }
    : { text: ICONS.folder, tone: "dim" },
  name: markMatches<Span>([{ text: name }], hits),
  note, mark: refused ? { text: "✕", tone: "wrong" } : undefined, refused,
})

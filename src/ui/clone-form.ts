// Clone repo's form: what to clone, with which layout, and the session's name, on one screen. It contacts and
// creates nothing.
//
//   const form = createCloneForm(app, presetId)
//   const request = await app.show(form)          // as it was left, each time; undefined for Esc
//   form.focus("name")                            // the next time, start in that field
import { basename } from "node:path"
import { createTextEditing, matchesShortcut, scrollIntoView, widthOf } from "tui"
import type { Frame, Key, Rect } from "tui"
import type { AppApi, Screen } from "../app/api.ts"
import { parseAddress } from "../clone/repository.ts"
import type { CloneAddress } from "../clone/repository.ts"
import { LOOSE, START, literalFit, nameOf, partOf, printable } from "../folders/names.ts"
import { Refusal } from "../git/run.ts"
import { checkName, presetRows } from "./adhoc.ts"
import type { PresetRow } from "./adhoc.ts"
import { BACK, STEP_NAMES, viewDraft } from "./draft.ts"
import { ICONS, ICON_COLUMNS, layoutSize, scrollField, wrapLine } from "./draw.ts"
import type { Ink, Pen, Rgb, Span } from "./draw.ts"
import { DETAILS_FROM, RAIL_FROM, createFrame, inside } from "./frame.ts"
import type { Section, Step } from "./frame.ts"
import { verb, word } from "./outcome.ts"

/** In the order they're asked. */
export const FIELDS = ["repository", "layout", "name"] as const
export type Field = (typeof FIELDS)[number]

export interface CloneRequest {
  address: CloneAddress
  presetId: string
  /** The session's base name, validated. */
  baseName: string
}

export interface CloneForm extends Screen<CloneRequest | undefined> {
  focus(field: Field): void
}

const HOST = "github.com/"
/**
 * What the field shows itself, as it's written before a repository: in the forms that parseAddress takes, and in a browser.
 */
const HOSTS = /^\s*(?:(?:(?:https?:\/\/)?(?:www\.)?github\.com(?::443)?|ssh:\/\/git@github\.com(?::22)?)\/|git@github\.com:)?/i
const editing = createTextEditing()
/** Going on to the next field, and back. As in a list, there's no end. */
const MOVES = { tab: 1, down: 1, "ctrl+n": 1, "shift+tab": -1, up: -1, "ctrl+p": -1 }

/** Whether a name starts so, in any case; accents count if they're typed. An icon before its first letter doesn't. */
const startsWith = (name: string, typed: string): boolean => [name, name.replace(/^[^\p{L}\p{N}]+/u, "")]
  .some((text) => (literalFit(nameOf(text), partOf(typed))?.close ?? LOOSE) <= START)

const LABELS: Record<Field, string> = { repository: "Repository", layout: "Layout", name: "Session name" }
/**
 * With enough rows, the boxes have an edge above and below, and a blank line between them; else only the one or the other.
 */
const SPACINGS = [[1, 1], [1, 0], [0, 1]] as const

/** What's in a box starts after the ⚡, or the room for it, and ends two columns before the box does. */
const BOX_MARGINS = 1 + ICON_COLUMNS + 2

/** A line of text, and the cursor's place in it. */
interface Text { value: string; cursor: number }

/** `matters`: it says what's wrong, or could be. */
interface Note extends Span { matters?: true }

/** What's in a field's box. */
interface Content {
  rows: number
  /** The one that's kept in view. Default: the first. */
  row?: number
  /** `on` says whether the field takes the keys. */
  draw: (pen: Pen, room: Rect, bg: Rgb, on: boolean) => void
}

const next = <T>(all: readonly T[], now: T, by: number): T => all[(all.indexOf(now) + by + all.length) % all.length]!
const NO_LAYOUTS = "No layouts are defined. Clone from GitHub needs a layout to launch."
const textOf = (value: string): Text => ({ value, cursor: value.length })

/** The layout with the ID `presetId` is chosen to begin with, else the one with the ID `code`, else the first. */
export function createCloneForm(app: AppApi, presetId?: string): CloneForm {
  const { context: { definitions: { presets }, home }, snapshot: { labels } } = app
  const layouts = presetRows(presets)
  const view = viewDraft(app, {})
  const pane = createFrame()

  let now: Field = "repository"
  let repository = textOf("")
  let address: CloneAddress | Refusal = addressOf("")
  const called = (id: string | undefined) => layouts.find((row) => row.id === id)
  let layout = called(presetId) ?? called("code") ?? layouts[0]
  let name = textOf("")
  let named = false // else the name is the repository's
  let letters = "" // typed on the layouts
  let told = false // Enter was pressed, and something isn't right
  let hidden = 0 // cells of a long text before what's in view
  let above = 0 // rows of the form over what's in view, if it doesn't fit
  let wheeled = false // so the field that takes the keys may be out of sight
  let done: ((result: CloneRequest | undefined) => void) | undefined

  function addressOf(text: string): CloneAddress | Refusal {
    try {
      return parseAddress(text, home)
    } catch (error) {
      if (error instanceof Refusal) return error
      throw error
    }
  }

  const known = () => address instanceof Refusal ? undefined : address
  const repositoryName = () => basename(known()?.destination ?? "")
  const sessionName = () => name.value || repositoryName()

  /** What's beside a field's label, and why Enter can't go on because of the field. */
  function check(field: Field): { note?: Note; problem?: string } {
    switch (field) {
      case "repository": {
        if (!(address instanceof Refusal)) return {}
        // While it's being typed, a few words are enough.
        const text = repository.value.trim() !== "" ? "Not a GitHub address" : told ? "Which repository?" : undefined
        return { problem: address.message, ...(text !== undefined && { note: { text, tone: "wrong", matters: true } }) }
      }
      case "layout":
        return layout ? { note: { text: layoutSize(presets[layout.id]!.tabs), tone: "dim" } } : { problem: NO_LAYOUTS }
      case "name": {
        if (sessionName() === "") return {} // the repository's, which isn't known yet
        const { invalid, taken } = checkName(sessionName(), labels)
        if (invalid !== undefined) return { problem: invalid, note: { text: invalid, tone: "wrong", matters: true } }
        // A branch's worktree adds its name to it. In a clone that's there already, the launch checks it.
        return { note: taken === undefined ? { text: "✓ free", tone: "soft" } : { text: taken, tone: "dim", matters: true } }
      }
    }
  }

  function follow() {
    if (!named) name = textOf(repositoryName())
  }

  function goOn() {
    const wrong = FIELDS.find((field) => check(field).problem !== undefined)
    if (wrong === undefined) {
      return done?.({ address: known()!, presetId: layout!.id, baseName: checkName(sessionName(), labels).name })
    }
    focus(wrong)
    told = true
  }

  function edit(text: Text) {
    const before = now === "repository" ? repository : name
    if (text.value === before.value) return void (before.cursor = text.cursor)
    told = false
    if (now === "repository") {
      const [{ length }] = HOSTS.exec(text.value)!
      repository = { value: text.value.slice(length), cursor: Math.max(0, text.cursor - length) }
      address = addressOf(repository.value)
      follow()
    } else {
      name = text
      named = text.value !== "" && text.value !== repositoryName()
    }
  }

  function focus(field: Field) {
    now = field
    wheeled = false
    letters = ""
    follow() // an emptied name is shown again
  }

  function choose(row: PresetRow) {
    layout = row
    focus("layout")
  }

  /** What starts with the letters typed so far, or if nothing does, with the last one. */
  function chooseBy(letter: string) {
    for (const typed of [letters + letter, letter]) {
      const found = typed.trim() === "" ? undefined
        : layouts.find((row) => startsWith(row.name, typed)) ?? layouts.find((row) => startsWith(row.id, typed))
      if (found === undefined) continue
      layout = found
      letters = typed
      return
    }
  }

  function scroll(action: NonNullable<Key["mouse"]>["action"]): boolean {
    const by = action === "scroll-down" ? 1 : action === "scroll-up" ? -1 : 0
    above += by // drawForm stops it at the ends
    wheeled ||= by !== 0
    return by !== 0
  }

  function keys(key: Key): boolean {
    if (matchesShortcut(key, "ctrl+c")) return false
    if (pane.keys(key)) return true
    if (key.mouse) return scroll(key.mouse.action)
    wheeled = false
    const by = Object.entries(MOVES).find(([shortcut]) => matchesShortcut(key, shortcut))?.[1]
    if (by !== undefined) return focus(next(FIELDS, now, by)), true
    if (matchesShortcut(key, "escape")) return done?.(undefined), true
    if (key.name === "enter") return goOn(), true
    if (now === "layout") {
      const by = matchesShortcut(key, "right") ? 1 : matchesShortcut(key, "left") ? -1 : 0
      if (by !== 0 && layout) choose(next(layouts, layout, by))
      else if (key.name === "char" && !key.ctrl && !key.alt) chooseBy(key.text)
      else return false
      return true
    }
    const edited = editing.edit(now === "repository" ? repository : name, key)
    if (edited === null) return false
    edit(edited)
    return true
  }

  // ---- Drawing ----

  /** What Enter does. */
  function sentence(): Ink {
    if (!known() || !layout) return []
    if (check("name").problem !== undefined) return [verb("Explain"), word("why this can't be a name")]
    return [verb("Choose where"), word("to clone"), { text: repositoryName(), bold: true }]
  }

  /** Each field is a step. What's in it can be read there, so the rail doesn't repeat it. */
  function rail(): Section[] {
    const has = { repository: known() !== undefined, layout: layout !== undefined, name: sessionName() !== "" }
    const fields = FIELDS.map((id): Step => (
      { name: STEP_NAMES[id], state: id === now ? "now" : has[id] ? "done" : "next", press: () => focus(id) }))
    const later = (["folder", "worktree"] as const).map((id): Step => ({ name: STEP_NAMES[id], state: "next" }))
    return [{ heading: "New clone", steps: [...fields, ...later] }]
  }

  /**
   * What the details say in place of the picture: after Enter, why it can't go on. Before that, only what can be too long
   * for its place over the field: why the name can't be one, and where there's no picture anyway, that it's taken.
   */
  function why(columns: number): Ink | undefined {
    const problem = (told ? FIELDS : ["name"] as const).map((field) => check(field).problem).find((said) => said !== undefined)
    if (problem !== undefined) return [{ text: problem, tone: "wrong" }]
    const { note } = check("name")
    return columns < DETAILS_FROM && note?.matters ? [note] : undefined
  }

  function draw(frame: Frame) {
    const cloned = known()
    const { columns } = frame.rect
    pane.draw(frame, {
      rail: columns >= RAIL_FROM ? rail() : [], // else the form says it all
      bar: { icon: ICONS.branch, lead: [{ text: "Clone from GitHub", bold: true }] },
      body: (pen, area) => drawForm(frame, pen, area),
      details: view.details({
        repository: cloned?.identity ?? "", folder: cloned?.destination, suggested: true, presetId: layout?.id,
        session: printable(sessionName()), typed: true,
        facts: [{ label: "Worktree", ink: [{ text: "a branch, once it's cloned", tone: "dim" }] }],
        why: why(columns),
      }),
      enter: sentence(),
      hints: [
        { keys: "tab", does: "next field", keep: 2 },
        ...(now === "layout" && layouts.length > 1 ? [{ keys: "← →", does: "choose", keep: 3 }] : []), ...BACK,
      ],
    })
  }

  /** The three fields, each in a box under its label, as roomy as they fit. If they don't, they scroll. */
  function drawForm(frame: Frame, whole: Pen, area: Rect) {
    const at = { x: area.x + 1, columns: area.columns - 2 }
    const contents: Record<Field, Content> = {
      repository: typed(frame, area, repository, HOST, "owner/repo"),
      layout: layout ? chips(at.columns - BOX_MARGINS + 2, layout) : words([{ text: NO_LAYOUTS, tone: "wrong" }], at.columns - BOX_MARGINS),
      name: typed(frame, area, name, "", repositoryName() || "the repository's"),
    }
    const least = FIELDS.reduce((rows, field) => rows + 1 + contents[field].rows, 0)
    const rowsWith = ([edge, gap]: readonly [number, number]) => least + 2 * edge * FIELDS.length + gap * (FIELDS.length - 1)
    const spacing = SPACINGS.find((spacing) => rowsWith(spacing) <= area.rows) ?? [0, 0]
    const [edge, gap] = spacing

    const heights = FIELDS.map((field) => 1 + contents[field].rows + 2 * edge)
    const tops = heights.map((_, index) => heights.slice(0, index).reduce((rows, height) => rows + height + gap, 0))
    const top = tops[FIELDS.indexOf(now)]!
    const all = rowsWith(spacing)
    above = Math.max(0, Math.min(above, all - area.rows))
    if (!wheeled) {
      // The row that the keys are for is in view, and if there's room for both, its field's label.
      const row = top + 1 + edge + (contents[now].row ?? 0)
      if (row - top < area.rows) above = scrollIntoView(above, top, area.rows, all)
      above = scrollIntoView(above, row, area.rows, all)
    }

    const pen = whole.within(area)
    FIELDS.forEach((field, index) => {
      drawField(pen, { ...at, y: area.y + tops[index]! - above, rows: heights[index]! }, field, contents[field], edge)
    })
  }

  function drawField(pen: Pen, at: Rect, field: Field, { rows, draw }: Content, edge: number) {
    const { x, y, columns } = at
    const on = field === now
    pen.hit(at, () => focus(field))
    // A note that matters takes the label's place if there's no room for both. What's still cut is in the details.
    const { note } = check(field)
    const beside = note !== undefined && widthOf(LABELS[field]) + 2 + widthOf(note.text) <= columns
    if (beside) pen.put(x + columns - widthOf(note.text), y, [note])
    const label: Span = !beside && note?.matters ? note : { text: LABELS[field], tone: "title", bold: true }
    pen.put(x, y, [label], { width: columns })

    const bg = pen.look.grey(on ? 0.13 : 0.06)
    const box = { x, y: y + 1, columns, rows: rows + 2 * edge }
    // The edges are half a row each.
    if (edge > 0) pen.boxes(box, pen.look.ground, [{ x: 0, y: 1, width: columns, height: 2 * box.rows - 2 }], bg)
    pen.fill({ ...box, y: box.y + edge, rows }, bg)
    if (on && !(field === "layout" && layout)) pen.put(x + 1, box.y + edge, [{ text: "⚡", tone: "hot", bold: true }], { bg })
    draw(pen, { x: x + 1 + ICON_COLUMNS, y: box.y + edge, columns: columns - BOX_MARGINS, rows }, bg, on)
  }

  /** A line of text, after what stands `before` it as long as both fit. The cursor is drawn only in `area`. */
  function typed(frame: Frame, area: Rect, { value, cursor }: Text, before: string, ghost: string): Content {
    return { rows: 1, draw(pen, { x, y, columns }, bg, on) {
      const text = printable(value)
      const from = widthOf(before + text) < columns ? pen.put(x, y, [{ text: before, tone: "dim" }], { bg }) : x
      const width = x + columns - from
      if (text === "") pen.put(from, y, [{ text: ghost, tone: "faint" }], { bg, width })
      if (!on) return void pen.put(from, y, [{ text }], { bg, width })
      const start = scrollField(text, cursor, width, hidden)
      hidden = start.hidden
      pen.put(from, y, [{ text: text.slice(start.from), tone: "strong", bold: true }], { bg, width, cut: true })
      if (inside(area, { x, y })) frame.cursor = { x: from + widthOf(text.slice(0, cursor)) - hidden, y, shape: "bar" }
    } }
  }

  function words(ink: Ink, columns: number): Content {
    const lines = wrapLine(ink, columns)
    return { rows: lines.length, draw: (pen, { x, y }, bg) => lines.forEach((line, row) => pen.put(x, y + row, line, { bg })) }
  }

  /** All layouts, in as many lines of so many `columns` as they take. Each has a ground, a column wider than its name. */
  function chips(columns: number, chosen: PresetRow): Content {
    const lines: { row: PresetRow; x: number; width: number }[][] = [[]]
    let x = 0
    for (const row of layouts) {
      const width = Math.min(columns, widthOf(row.name) + 2)
      if (x + width > columns) {
        lines.push([])
        x = 0
      }
      lines.at(-1)!.push({ row, x, width })
      x += width + 1
    }
    return {
      rows: lines.length, row: lines.findIndex((line) => line.some(({ row }) => row === chosen)),
      draw: (pen, room, ground, on) => lines.forEach((line, index) => line.forEach(({ row, x, width }) => {
        const chip = { x: room.x - 1 + x, y: room.y + index, columns: width, rows: 1 }
        const bg = row !== chosen ? ground : pen.look.grey(on ? 0.3 : 0.2)
        const name: Span = { text: row.name, tone: row === chosen ? "strong" : "soft", bold: row === chosen }
        // ← → choose another one.
        const edge = (text: string): Span => ({ text: on && row === chosen ? text : " ", tone: "hot", bold: true })
        pen.put(chip.x, chip.y, [edge("‹"), name, edge("›")], { bg, width })
        pen.hit(chip, () => choose(row))
      })),
    }
  }

  return {
    keys, view: draw,
    open: (resolve) => void (done = resolve),
    close: () => void (done = undefined),
    focus,
  }
}

// The launcher's one list screen: an optional text field, rows, and details of the highlighted one.
// Home, Edit MRU and most screens of a draft are made with createList, which draws them in the launcher's frame
// (src/ui/frame.ts). The folder screen (src/ui/folders.ts) and Clone repo's form (src/ui/clone-form.ts) use the frame
// themselves. Messages, waits and confirmations are sheets over it: see src/ui/sheet.ts.
//
// tui draws the cells and edits the text. The field is ours instead of tui's Input, because an
// Input takes keys before the screen does (Ctrl-D, which removes an Edit MRU entry, would delete a
// character), and because keys typed while no screen was open are replayed into the next one.
import { createTextEditing, matchesShortcut, scrollIntoView } from "tui"
import type { Frame, Key, Rect } from "tui"
import type { Screen } from "../app/api.ts"
import { drawRow } from "./draw.ts"
import type { Ink, Pen, RowInk, Span, Tone } from "./draw.ts"
import { createFrame } from "./frame.ts"
import type { FrameContent } from "./frame.ts"

/** The launcher's name, where it can't be drawn. */
export const TITLE = "SE/SESSION/IST"

const editing = createTextEditing()

// ---- The list screen --------------------------------------------------------

export interface ListOptions<R> {
  /** Shown dimmed while the field is empty. */
  ghost?: () => string
  /** The text to open with. Default empty. */
  query?: string

  /** The rows for the text, in order. Called when the text changes and by refresh(). Default: no rows, no list. */
  rows?: (query: string) => readonly R[]
  /** A row's identity: the highlight follows it through refresh(). */
  rowKey?: (row: R) => string
  /** The rowKey to highlight first. Default: where a new text starts. Typing always goes back to there. */
  highlight?: string
  /** Which row a new text highlights, by its index. Default: the first. */
  start?: (rows: readonly R[], query: string) => number
  /** Whether a blank line separates two adjacent rows. */
  gapBetween?: (above: R, below: R) => boolean
  /** What the list says when it has no rows. Default: "No matches". */
  empty?: () => string
  /** What it looks like. */
  frame: ListFrame<R>

  /** Keys that end the screen besides Enter, as tui shortcuts: "escape", "ctrl+r", "alt+g". Not Ctrl-C, which cancels the launcher. */
  shortcuts?: readonly string[]
  /** The screen's own keys, such as Tab, which don't end it. Return false for the others. */
  onKey?: (key: Key) => boolean
  /** Enter ends the screen even without a row, as when typing a name. Default: it then does nothing. */
  enterWithoutRow?: boolean
  /** Called whenever the screen opens and closes. */
  onOpen?: () => void
  onClose?: () => void
}

/** What a list shows in the launcher's frame. Without the option `rows`, the details have all the room. */
export interface ListFrame<R> {
  /** Default: the row's key. */
  row?: (row: R, query: string) => RowInk
  /** What a row's group is called, over the first of its rows. Default: no headings. */
  heading?: (row: R) => string | undefined
  /** Default: "title". */
  headingTone?: (row: R) => Tone
  /** There's nothing to type: a screen to read, say. Give it a `lead` instead. */
  field?: false
  /**
   * Everything around the rows, asked for with each frame: see src/ui/frame.ts. The list itself adds the
   * body and the field, the note "Loading…" while it's busy, and what `empty` says, in the details. They
   * start at their top for another row.
   */
  around: (list: ListView<R>) => ListSurroundings
}

export interface ListView<R> {
  /** The highlighted row. */
  row: R | undefined
  /** The rows for the text. */
  rows: readonly R[]
  query: string
  /** The rows are still on their way, or new ones are. */
  busy: boolean
  /** Do as this shortcut does, or as "enter": for a click on what stands for it. */
  press: (key: string) => void
}

/** `rest` is drawn after the typed text: the rest of the highlighted name, say. */
export type ListSurroundings =
  Omit<FrameContent, "body" | "bar"> & Pick<FrameContent["bar"], "chosen" | "lead" | "note"> & { rest?: Ink }

export interface ListResult<R> {
  /** "enter", or the shortcut that was pressed. */
  key: string
  query: string
  /** The highlighted row. */
  row?: R
}

/** Keeps its text and highlight when it's shown again, so Back returns to the same view. */
export interface ListScreen<R> extends Screen<ListResult<R>> {
  readonly query: string
  readonly row: R | undefined
  /** Replace the text, with the cursor at its end, and highlight `highlight`, or what a new text does. */
  setQuery(query: string, highlight?: string): void
  /** Ask for the rows again. The highlight stays on the same row; if that has gone, it goes where a new text has it. */
  refresh(): void
  /** The highlighted row is about to go: move the highlight to the next one, or from the last to the one before. */
  stepAside(): void
  /**
   * While busy, new rows are on their way. The field works, but Enter and the shortcuts wait for
   * setBusy(false); of those, only Escape still acts at once. If the row that such a key was pressed on
   * has gone by then, Enter does nothing and a shortcut ends the screen without a row.
   */
  setBusy(busy: boolean): void
}

const BUSY_NOTE_MS = 300

export function createList<R>(options: ListOptions<R>): ListScreen<R> {
  const rowKey = options.rowKey ?? String
  const hasField = options.frame.field !== false
  const pane = createFrame()
  const framed = createRows()
  let done: ((result: ListResult<R>) => void) | undefined
  let query = options.query ?? ""
  let cursor = query.length

  let rows: readonly R[] | undefined // asked for when first needed
  let highlighted = options.highlight
  let index = 0

  let busy = false
  let busyNote = false
  let busyTimer: NodeJS.Timeout | undefined
  let held: { key: string; on: string | undefined } | undefined // `on` is the rowKey highlighted at the time
  let redraw = () => {}

  let page = 1 // how many rows the last frame had room for
  /** The highlight was clicked, so the row stays where it is for a second click. */
  let clicked = false

  function current(): readonly R[] {
    if (rows === undefined) {
      rows = options.rows?.(query) ?? []
      const at = highlighted === undefined ? -1 : rows.findIndex((row) => rowKey(row) === highlighted)
      select(at >= 0 ? at : options.start?.(rows, query) ?? 0)
    }
    return rows
  }

  function select(at: number) {
    index = at
    const row = rows?.[at]
    highlighted = row === undefined ? undefined : rowKey(row)
    clicked = false
  }

  function move(by: number, wraps = true) {
    const count = current().length
    if (count === 0) return
    select(wraps ? (index + by + count) % count : Math.max(0, Math.min(count - 1, index + by)))
  }

  function setText(next: string, at: number) {
    cursor = at
    if (next === query) return
    query = next
    rows = undefined
    highlighted = undefined
  }

  function end(key: string) {
    const row = current()[index]
    if (busy && key !== "escape") held = { key, on: highlighted }
    else finish(key, row)
  }

  function finish(key: string, row: R | undefined) {
    if (key === "enter" && row === undefined && !options.enterWithoutRow) return
    done?.({ key, query, ...(row !== undefined && { row }) })
  }

  const shortcutOf = (key: Key) => options.shortcuts?.find((name) => matchesShortcut(key, name))

  function keys(key: Key): boolean {
    if (matchesShortcut(key, "ctrl+c")) return false
    // What came after the held key was meant for whatever it opens.
    if (held !== undefined && !matchesShortcut(key, "escape")) return true
    if (pane.keys(key)) return true
    if (key.mouse?.action === "scroll-down") return move(1, false), true
    if (key.mouse?.action === "scroll-up") return move(-1, false), true
    if (key.mouse) return false
    if (options.onKey?.(key)) return true
    const shortcut = shortcutOf(key)
    if (shortcut !== undefined) return end(shortcut), true
    if (key.name === "enter") return end("enter"), true
    if (matchesShortcut(key, "down") || matchesShortcut(key, "ctrl+n")) return move(1), true
    if (matchesShortcut(key, "up") || matchesShortcut(key, "ctrl+p")) return move(-1), true
    if (key.name === "pagedown") return move(Math.max(1, page - 1), false), true
    if (key.name === "pageup") return move(-Math.max(1, page - 1), false), true
    if (!hasField) return false
    const edited = editing.edit({ value: query, cursor }, key)
    if (edited === null) return false
    setText(edited.value, edited.cursor)
    return true
  }

  // ---- Drawing ----

  function view(frame: Frame) {
    redraw = frame.redraw
    const all = current()
    const around = options.frame.around({ row: all[index], rows: all, query, busy, press: end })
    const { details } = around
    const says = options.rows && all.length === 0 && !busy ? options.empty?.() ?? "No matches" : undefined
    pane.draw(frame, {
      ...around,
      bar: {
        chosen: around.chosen, lead: around.lead, note: busyNote ? [{ text: "Loading…", tone: "dim" }] : around.note,
        field: hasField ? { text: query, cursor, ghost: options.ghost?.(), rest: around.rest } : undefined,
      },
      body: options.rows && says === undefined ? drawBody : undefined,
      details: says === undefined ? details && { of: highlighted, ...details }
        : { facts: [], ...details, why: [{ text: says, tone: "dim" }] },
    })
  }

  function drawBody(pen: Pen, area: Rect) {
    page = area.rows
    const { row: inkOf = (row: R): RowInk => ({ name: [{ text: rowKey(row) }] }), heading, headingTone } = options.frame
    framed.draw(pen, area, {
      rows: current(), at: index, still: clicked, heading, headingTone, gapBetween: options.gapBetween,
      drawRow(row, rect, at) {
        drawRow(pen, rect, inkOf(row, query), at === index)
        pen.hit(rect, () => {
          select(at)
          clicked = true
        }, { of: rowKey(row), press: () => {
          select(at)
          end("enter")
        } })
      },
    })
  }

  return {
    get query() { return query },
    get row() { return current()[index] },
    setQuery(next, highlight) {
      query = next
      cursor = next.length
      rows = undefined
      highlighted = highlight
      redraw()
    },
    refresh() {
      rows = undefined
      redraw()
    },
    stepAside() {
      select(index + 1 < current().length ? index + 1 : index - 1)
      redraw()
    },
    setBusy(next) {
      busy = next
      clearTimeout(busyTimer)
      busyNote = false
      if (busy) {
        // A quick refresh shows no note.
        busyTimer = setTimeout(() => {
          busyNote = true
          redraw()
        }, BUSY_NOTE_MS)
      } else if (held !== undefined) {
        const { key, on } = held
        held = undefined
        const row = current()[index]
        // Enter before there were any rows is for whichever comes first.
        finish(key, on === highlighted || (on === undefined && key === "enter") ? row : undefined)
      }
      redraw()
    },
    open(resolve) {
      done = resolve
      options.onOpen?.()
    },
    close() {
      done = undefined
      held = undefined
      options.onClose?.()
    },
    keys, view,
    decides: (key) => shortcutOf(key) !== undefined,
  }
}

// ---- Rows in the frame ----------------------------------------------------------

export interface RowsLook<R> {
  rows: readonly R[]
  /** The highlighted one, or -1. */
  at: number
  /** The highlight was clicked: its row stays where it is, for a second click. */
  still?: boolean
  /** What a row's group is called, over the first of its rows. */
  heading?: (row: R) => string | undefined
  /** Default: "title". */
  headingTone?: (row: R) => Tone
  gapBetween?: (above: R, below: R) => boolean
  /** One line. */
  drawRow: (row: R, rect: Rect, at: number) => void
}

/** Draws rows in their groups, scrolled so that the highlight is in view. It remembers where they're scrolled to. */
export function createRows() {
  let offset = 0
  return {
    /** Returns how many lines are above, and how many there are. */
    draw<R>(pen: Pen, area: Rect, { rows, at: index, still = false, heading, headingTone, gapBetween, drawRow }: RowsLook<R>) {
      // A row, the heading of a group, or a blank line.
      const lines: (number | Span | undefined)[] = []
      rows.forEach((row, at) => {
        const above = at > 0 ? rows[at - 1]! : undefined
        const group = heading?.(row)
        const begins = group !== undefined && (above === undefined || heading?.(above) !== group)
        if (above !== undefined && (begins || gapBetween?.(above, row))) lines.push(undefined)
        if (begins) lines.push({ text: group, tone: headingTone?.(row) ?? "title", bold: true })
        lines.push(at)
      })
      // The first row comes with its heading. A line or two around the highlight show that the list goes on.
      const at = index <= 0 && !still && area.rows > 1 ? 0 : Math.max(0, lines.indexOf(index))
      const margin = still ? 0 : Math.min(2, (area.rows - 1) >> 1)
      offset = scrollIntoView(offset, Math.max(0, at - margin), area.rows, lines.length)
      offset = scrollIntoView(offset, Math.min(lines.length - 1, at + margin), area.rows, lines.length)
      lines.slice(offset, offset + area.rows).forEach((line, y) => {
        const rect = { ...area, y: area.y + y, rows: 1 }
        if (typeof line === "number") drawRow(rows[line]!, rect, line)
        else if (line) pen.put(area.x + 1, rect.y, [line], { width: area.columns - 2 })
      })
      return { above: offset, lines: lines.length }
    },
  }
}

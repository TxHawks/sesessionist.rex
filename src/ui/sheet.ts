// Sheets: what's shown over the screen that it's about, which stays drawn under it, dimmed. The waits, messages and
// confirmations (wait.ts, message.ts, confirm.ts) are all made with createSheet:
//
//   createSheet<"back" | "dismiss">({
//     mark: () => ({ text: "✕", tone: "hot" }),
//     lines: ["Couldn't launch project atlas.", "Directory not found:", "~/code/atlas"],
//     buttons: [
//       { label: "back", keys: ["b"], result: "back" },
//       { label: "dismiss", keys: ["escape", "ctrl+c"], shown: ["escape"], result: "dismiss" },
//     ],
//     enter: () => 0,                                  // Enter presses the first one, which stands out
//   })
//
// The result is that of the button that was clicked, or whose key was pressed. A sheet is a Screen like any other, for
// app.show(). The controller knows by isSheet() to draw it over the screen before, which gets no keys or clicks. What
// doesn't fit scrolls; the buttons are always there.
//
// Text typed over a wait goes to the next screen's field, but never to a sheet: see src/app/api.ts.
import { matchesShortcut, widthOf } from "tui"
import type { Frame, Key, Rect } from "tui"
import type { Screen } from "../app/api.ts"
import { createPen, inkWidth, layPath, wrapLine } from "./draw.ts"
import type { Hit, Ink, Pen, Span, Tone } from "./draw.ts"
import { createFrame, hintsInk, inside, keyLabel, moreInk } from "./frame.ts"
import type { Hint } from "./frame.ts"

export interface Button<T> {
  /** What it does: "back". Or if it has no key, the name of a choice: "Keep history". */
  label: string
  /** The keys that press it. */
  keys?: readonly string[]
  /** The keys before its label, as in the frame's footer: `esc b back`. Default: `keys`. */
  shown?: readonly string[]
  result: T
}

interface SheetOptions<T> {
  /** Text that's safe to display. The first line is the heading. */
  lines: readonly string[]
  /** Before the heading. */
  mark?: () => Span
  /** The mark stays in view when the heading is scrolled away: it's a spinner. */
  markStays?: boolean
  buttons: readonly Button<T>[]
  /** Which button Enter presses. Default: none. */
  enter?: () => number
  /** What other keys do, on a line under the buttons. It's left out where it's tight. */
  legend?: readonly Omit<Hint, "keep">[]
  /** The keys that scroll the text, as they're written. PgUp, PgDn and the wheel do, too. Default: the arrow keys. */
  scrollKeys?: string
  /**
   * Keys that it wants before the buttons and the text do. Return false for the others.
   * `scrolls`: not all of the text fits.
   */
  onKey?: (key: Key, scrolls: boolean, done: (result: T) => void) => boolean
  ignoresTypeAhead?: boolean
}

export interface Sheet<T> extends Screen<T> {
  /** Draw it over `under`, dimmed, or over an empty frame, as `view` does. */
  drawOver(frame: Frame, under?: Pick<Screen<never>, "view">): void
  /** Draw it again, once it has been drawn. */
  redraw(): void
}

export const isSheet = <T>(screen: Screen<T>): screen is Sheet<T> => "drawOver" in screen

/** How far what's under a sheet fades into the ground, and then into the sheet's shadow, from 0 to 1. */
const [DIMMED, SHADED] = [0.62, 0.35]
/**
 * Wide enough for most texts, and the most for the sake of a long line. Only a longer path or word gets more, if there is.
 */
const [COLUMNS, COLUMNS_MOST] = [64, 100]
/** From here on, there's room beside the sheet and in it, and above and below its parts. */
const LOOSE_FROM = { columns: 60, rows: 16 }
/** The cells before and after a button's label, with room for the ↵ before it. */
const [WIDE_PAD, NARROW_PAD] = [[3, 3], [2, 1]] as const
const BUTTON_GAP = 2

type Pad = readonly [before: number, after: number]

/** A button, from the top left of where the buttons are. */
interface Placed<T> { button: Button<T>; x: number; y: number; columns: number; label: Ink[] }

const widest = (texts: readonly string[]): number => texts.reduce((most, text) => Math.max(most, widthOf(text)), 0)

/** `esc b back`. The keys stand out, and aren't broken off from the first word. A choice has none, so its name does. */
function labelInk({ label, keys = [], shown = keys }: Button<unknown>, chosen: boolean): Ink {
  const [first, second]: Tone[] = chosen ? ["onHot", "onHot"] : ["text", "soft"]
  if (shown.length === 0) return [{ text: label, tone: second, bold: chosen }]
  return [{ text: `${shown.map(keyLabel).join(" ")} `.replaceAll(" ", "\u00a0"), tone: first, bold: chosen }, { text: label, tone: second }]
}

export function createSheet<T>(options: SheetOptions<T>): Sheet<T> {
  const { lines, buttons, scrollKeys = "↑ ↓" } = options
  const legend = hintsInk(options.legend ?? [])
  const [firstLine = "", ...otherLines] = lines
  const widths = { others: widest(otherLines), word: widest(lines.flatMap((text) => text.split(" "))) }
  const empty = createFrame()
  let done = (_result: T) => {}
  let redraw = () => {}
  let hits: Hit[] = []
  let offset = 0
  // From the last frame: the rows of text on display, and how many more there are.
  let page = 1
  let hidden = 0

  /** Whether Enter presses it. */
  const isChosen = (button: Button<T>): boolean => button === buttons[options.enter?.() ?? -1]

  function scroll(by: number): true {
    offset = Math.max(0, Math.min(hidden, offset + by))
    return true
  }

  function keys(key: Key): boolean {
    if (options.onKey?.(key, hidden > 0, done)) return true
    const { mouse } = key
    if (mouse?.action === "press" && mouse.button === "left") hits.findLast(({ rect }) => inside(rect, mouse))?.press()
    const is = (name: string) => matchesShortcut(key, name)
    if (mouse?.action === "scroll-up" || is("up") || is("shift+up")) return scroll(-1)
    if (mouse?.action === "scroll-down" || is("down") || is("shift+down")) return scroll(1)
    if (key.name === "pageup") return scroll(-page)
    if (key.name === "pagedown") return scroll(page)
    const pressed = key.name === "enter" ? buttons[options.enter?.() ?? -1] : buttons.find((button) => button.keys?.some(is))
    if (pressed) done(pressed.result)
    return pressed !== undefined || !is("ctrl+c")
  }

  // ---- Drawing ----

  function drawOver(frame: Frame, under?: Pick<Screen<never>, "view">) {
    redraw = frame.redraw
    if (under) under.view(frame)
    else empty.draw(frame, { rail: [], bar: {}, hints: [] })
    frame.cursor = null
    hits = []
    const pen = createPen(frame, hits)
    pen.fade(frame.rect, pen.look.ground, DIMMED)
    drawSheet(pen, frame.rect)
  }

  function drawSheet(pen: Pen, screen: Rect) {
    const { look } = pen
    const bg = look.grey(0.11)
    const wide = screen.columns >= LOOSE_FROM.columns
    const loose = screen.rows >= LOOSE_FROM.rows
    const side = wide ? 3 : 1
    const heading = headingInk()
    const line = Math.max(inkWidth(heading), widths.others)
    const wanted = Math.max(COLUMNS, Math.min(COLUMNS_MOST, line + 2 * side), widths.word + 2 * side)
    const columns = Math.min(screen.columns - (wide ? 6 : 0), wanted)
    const width = Math.max(1, columns - 2 * side)

    const text = textLines(heading, width, loose)
    const pad = wide ? WIDE_PAD : NARROW_PAD
    const placed = placeButtons(width, pad)
    const buttonRows = Math.max(...placed.map(({ y, label }) => y + label.length))
    const legendRows = loose && legend.length > 0 && inkWidth(legend) <= width ? 2 : 0
    const [edge, gap] = loose ? [1, 2] : [0, 1]
    const room = Math.max(1, screen.rows - 4 * edge - gap - buttonRows - legendRows)
    const scrolls = text.length > room
    page = scrolls ? Math.max(1, room - 1) : text.length
    hidden = text.length - page
    offset = Math.min(offset, hidden)

    const rows = 2 * edge + page + (scrolls ? 1 : 0) + gap + buttonRows + legendRows
    const x = screen.x + ((screen.columns - columns) >> 1)
    const top = screen.y + Math.max(0, Math.floor((screen.rows - rows) * 0.4))
    pen.fade({ x: x + columns, y: top + 1, columns: 2, rows: rows - 1 }, look.shadow, SHADED)
    pen.fade({ x: x + 2, y: top + rows, columns, rows: 1 }, look.shadow, SHADED)
    pen.fill({ x, y: top, columns, rows }, bg)

    let y = top + edge
    const put = (ink: Ink) => pen.put(x + side, y++, ink, { bg, width })
    text.slice(offset, offset + page).forEach(put)
    if (scrolls) {
      const mark = offset > 0 && options.markStays ? markInk() : []
      put([...mark, ...moreInk(offset, hidden - offset, width - inkWidth(mark), scrollKeys)])
    }
    y += gap
    for (const button of placed) drawButton(pen, { ...button, x: x + side + button.x, y: y + button.y }, pad)
    y += buttonRows
    if (legendRows > 0) {
      y++
      put(legend)
    }
  }

  function markInk(): Span[] {
    const mark = options.mark?.()
    return mark ? [mark, { text: "\u00a0\u00a0" }] : [] // spaces that a line isn't broken at
  }

  const headingInk = (): Span[] => [...markInk(), { text: firstLine, tone: "strong" }]

  function textLines(heading: Span[], width: number, loose: boolean): Ink[] {
    const bold = inkWidth(heading) <= width // else it's a paragraph
    return [
      ...wrapLine(heading.map((span) => ({ ...span, bold })), width),
      ...(loose && otherLines.length > 0 && otherLines[0] !== "" ? [[]] : []),
      ...otherLines.flatMap((text) => wrapLine(layPath([/^~?\//.test(text) ? { text, path: true } : { text, tone: "soft" }]), width)),
    ]
  }

  /** In as many rows as they need. A label that's wider than all of `width` wraps. */
  function placeButtons(width: number, [before, after]: Pad): Placed<T>[] {
    let [x, y, below] = [0, 0, 0]
    return buttons.map((button) => {
      const label = wrapLine(labelInk(button, isChosen(button)), Math.max(1, width - before - after))
      const columns = before + Math.max(...label.map(inkWidth)) + after
      if (x > 0 && x + columns > width) [x, y] = [0, below]
      const placed = { button, x, y, columns, label }
      x += columns + BUTTON_GAP
      below = y + label.length
      return placed
    })
  }

  function drawButton(pen: Pen, { button, x, y, columns, label }: Placed<T>, [before]: Pad) {
    const { look } = pen
    const chosen = isChosen(button)
    const bg = chosen ? look.hot : look.grey(0.2)
    const rect = { x, y, columns, rows: label.length }
    pen.fill(rect, bg)
    label.forEach((ink, row) => pen.put(x + before, y + row, ink, { bg }))
    if (chosen) pen.put(x + before - 2, y, [{ text: "↵", tone: "onHot", bold: true }], { bg })
    pen.hit(rect, () => done(button.result))
  }

  return {
    ignoresTypeAhead: options.ignoresTypeAhead,
    open(resolve) { done = resolve },
    keys,
    view: (frame) => drawOver(frame),
    drawOver,
    redraw: () => redraw(),
  }
}

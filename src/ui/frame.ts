// The frame that the launcher's screens are drawn in: a rail, a bar with the text field, the body, its details, a footer.
//
// A screen says what's in them, the frame decides where they go at this size, what gives way, and where clicks land:
//
//   const pane = createFrame()
//   view: (frame) => pane.draw(frame, {
//     rail: [{ heading: "New session", steps: [
//       { name: "Folder", value: [{ text: "~/code/api", path: true }], state: "done", press: backToFolder },
//       { name: "Name", state: "now" },
//     ] }],
//     bar: { field: { text, cursor, ghost: "A name for the session" }, note: [{ text: "✓ free", tone: "soft" }] },
//     body: (pen, area) => …,
//     details: { facts: [{ label: "Session", ink: [{ text }] }, …], picture: { tabs, prompt } },
//     enter: [{ text: "Start " }, { text, bold: true }], hints: [{ keys: "escape", does: "back", keep: 1 }],
//   })
//   keys: (key) => pane.keys(key) || …
//
// Lists needn't do that themselves: createList (src/ui/list.ts) has a `frame` option for all but the bar and the body.
//
//   from 112 columns   rail, body, details
//   from 76 columns    body, details; one line at the top says what the rail would
//   below              body, and the details under it, without the picture
//
// The picture also goes if there are too few rows. What's too long for its place wraps, and scrolls with the details.
import { matchesShortcut, widthOf } from "tui"
import type { Frame, Key, Rect } from "tui"
import { ICON_COLUMNS, ICON_GAP, createPen, drawGround, drawPicture, inkWidth, layPath, pictureRows, scrollField, wrapLine } from "./draw.ts"
import type { Hit, Ink, Pen, Picture, Rgb, Span } from "./draw.ts"

// ---- What a screen says -----------------------------------------------------------

/** Something in the rail to look at or to do. */
export interface Entry {
  icon: Span
  name: string
  /** Flush right: how many there are. */
  count?: number
  /** Flush right: the shortcut that does the same, "alt+z". Without a rail, it's on the top line. */
  keys?: string
  /** Its name on the top line. */
  short?: string
  /** It's what the screen shows now. */
  chosen?: boolean
  press?: () => void
}

/** Something that a launch needs to know. */
export interface Step {
  name: string
  /** What was decided, or is highlighted. */
  value?: Ink
  /** Its value follows from another one. So the top line leaves it out. */
  implied?: boolean
  state: "done" | "now" | "next"
  /** Go back to it. */
  press?: () => void
}

export type Section = { heading: string } & ({ entries: readonly Entry[] } | { steps: readonly Step[] })

export interface Field {
  text: string
  /** The cursor's place in the text. */
  cursor: number
  /** Shown while there's no text: what to type. */
  ghost?: string
  /** Shown after the text: the rest of what it's taken for. */
  rest?: Ink
}

export interface Bar {
  /** In place of the ⚡, which is where typing goes. */
  icon?: string
  /** What's chosen in the rail, for when there's no rail. */
  chosen?: string
  /** Before the field, or instead of one: a title, or where typing goes on from. */
  lead?: Ink
  field?: Field
  /** Flush right: a count, a problem. */
  note?: Ink
}

export interface Fact {
  label: string
  /** Without it, the fact is shown as unknown: — */
  ink?: Ink
}

export interface Details {
  /** What they're about. They scroll back to their top when that changes. */
  of?: string
  /** Always the same ones on a screen, so that the picture stays put. */
  facts: readonly Fact[]
  /** What you'd get. */
  picture?: Picture
  /** Why there's no picture, above all because this can't be launched. */
  why?: Ink
}

export interface Hint {
  /** A tui shortcut, "ctrl+r", or keys as they're written: "← →". */
  keys: string
  does: string
  /** Hints are left out where it's tight, those with the lowest number first. */
  keep: number
}

export interface FrameContent {
  rail: readonly Section[]
  bar: Bar
  /** Warnings, under the bar. */
  notices?: readonly Ink[]
  /**
   * Draws the body: a list, columns, a form. The first and the last column of `area` are for the highlight, so that text
   * lines up with the bar if it starts one column in. The pen's `hit` takes the places to click. Without a body, the
   * details have all the room, as beside a name that's typed.
   */
  body?: (pen: Pen, area: Rect) => void
  /** About what's highlighted, or would be made. Without details, the body has all the room. */
  details?: Details
  /** A line over the footer, about what its keys do. */
  remark?: string
  /** What Enter does, as a sentence. Nothing if it does nothing. */
  enter?: Ink
  hints: readonly Hint[]
}

export interface LauncherFrame {
  /** Draw all of the screen. */
  draw(frame: Frame, content: FrameContent): void
  /**
   * Takes the keys that scroll the details, the wheel over them, and clicks. Ask it first; it returns false for the rest.
   */
  keys(key: Key): boolean
}

const MODIFIERS: Record<string, string> = { alt: "⌥", ctrl: "⌃", shift: "⇧" }

// ---- How it's written, on sheets too ------------------------------------------------

/** How a tui shortcut is written: "alt+z" is ⌥ Z, "escape" is esc. */
export function keyLabel(shortcut: string): string {
  const parts = shortcut.split("+")
  const key = parts.pop()!
  const name = key === "escape" ? "esc" : key.length === 1 && parts.length > 0 ? key.toUpperCase() : key
  return [...parts.map((part) => MODIFIERS[part] ?? part), name].join(" ")
}

/** Keys and what they do, side by side: `tab next group    esc close`. */
export const hintsInk = (hints: readonly Pick<Hint, "keys" | "does">[]): Ink => hints.flatMap(({ keys, does }, index): Ink =>
  [{ text: `${index > 0 ? "    " : ""}${keyLabel(keys)} `, tone: "soft" }, { text: does, tone: "dim" }])

/** The keys that scroll what's beside or under a list, whose own arrow keys move the highlight. */
export const SCROLL_KEYS = "⇧ ↑ ↓"

/** Where a text doesn't fit: how many lines there are above and below, and if there's room, the keys that scroll it. */
export function moreInk(above: number, below: number, width: number, keys = SCROLL_KEYS): Ink {
  const more: Span = { text: `${above > 0 ? `↑ ${above} ` : ""}${below > 0 ? `↓ ${below} ` : ""}more`, tone: "dim" }
  const said: Ink = [more, { text: `   ${keys}`, tone: "soft" }]
  return inkWidth(said) <= width ? said : [more]
}

// ---- Where it goes ------------------------------------------------------------------

const RAIL_COLUMNS = 28
/** From this many columns, there's a rail. */
export const RAIL_FROM = 112
/** From this many columns, the details are beside the body, not under it. */
export const DETAILS_FROM = 76
/** The body never has fewer rows, except in a pane that's too low for anything. */
const LIST_ROWS = 3
/** With this many rows for the body, there can be blank lines around things. */
const LOOSE_FROM = 10
const LABEL_COLUMNS = 10
/** The fewest columns to type in beside something else. */
const FIELD_LEAST = 12
/** The fewest columns for what Enter does beside a hint. */
const SENTENCE_LEAST = 30
/** The most of a path in that sentence: the details have all of it. */
const PATH_COLUMNS = 34
const DOUBLE_CLICK_MS = 500
const NOWHERE: Rect = { x: 0, y: 0, columns: 0, rows: 0 }

const BRAND: Ink = [
  { text: "SE", tone: "soft", bold: true }, { text: "/", tone: "hot", bold: true }, { text: "SESSION", tone: "soft", bold: true },
  { text: "/", tone: "hot", bold: true }, { text: "IST", tone: "soft", bold: true },
]

/** The version of a launcher that isn't the installed one. */
export interface Cue { branch: string; commit: string }
/** Fewer columns than this say too little of it. */
const CUE_LEAST = 16
let cue: Cue | undefined

/** Show it with the launcher's name on every screen from now on. It's the same for all of them, as the name is. */
export function showCue(shown: Cue | undefined): void {
  cue = shown
}

type Row = Omit<Rect, "rows">

export const inside = ({ x, y, columns, rows }: Rect, at: { x: number; y: number }) =>
  at.x >= x && at.x < x + columns && at.y >= y && at.y < y + rows

export function createFrame(): LauncherFrame {
  // What the last frame drew, for the mouse.
  let hits: Hit[] = []
  let detailsArea = NOWHERE
  let lastClick: { hit: Hit; at: number } | undefined

  let fieldOffset = 0
  let detailsOffset = 0
  let detailsOf: string | undefined

  function draw(frame: Frame, content: FrameContent) {
    hits = []
    detailsArea = NOWHERE
    const pen = createPen(frame, hits)
    const { columns, rows } = frame.rect
    const { rail, bar, body, enter = [], hints } = content
    pen.fill(frame.rect, pen.look.ground)

    const railed = columns >= RAIL_FROM
    const side = columns >= 60 ? 3 : 1
    const x = side + (railed ? RAIL_COLUMNS : 0)
    const width = Math.max(1, columns - x - side)
    const line = (y: number) => ({ x, y, columns: width })

    const wrapped = (lines: readonly Ink[]): Ink[] => lines.flatMap((ink) => wrapLine(ink, width))
    const notices = wrapped(content.notices ?? [])
    const remark = wrapped(remarkOf(content))
    const roomy = columns >= DETAILS_FROM
    const divide = (under: boolean) => divideRows(rows, { top: !railed, notices: notices.length, remark: remark.length, under })
    let { details } = content
    let at = divide(details !== undefined && body !== undefined && !roomy)
    // What has no room is in the details, too, because they scroll: if need be, in some made for it.
    if (details === undefined && at.noticeRows + at.remarkRows < notices.length + remark.length) {
      details = { facts: [] }
      at = divide(true)
    }
    const cut = [
      ...(bar.note !== undefined && inkWidth(bar.note) > width ? [bar.note] : []),
      ...(at.noticeRows < notices.length ? content.notices! : []), ...(at.remarkRows < remark.length ? remarkOf(content) : []),
    ]

    if (railed) drawRail(pen, { x: 0, y: 0, columns: RAIL_COLUMNS, rows }, at.barY, at.noticeY, rail)
    else drawTop(pen, line(at.topY), rail)
    drawBar(frame, pen, line(at.barY), bar, !railed)
    drawText(pen, line(at.noticeY), notices, at.noticeRows)
    drawText(pen, line(at.footerY - at.remarkRows), remark, at.remarkRows)
    drawFooter(pen, line(at.footerY), enter, hints)

    if (details?.of !== detailsOf) {
      detailsOf = details?.of
      detailsOffset = 0
    }
    const area = { x: x - 1, y: at.bodyY, columns: width + 2, rows: at.bodyRows }
    if (details === undefined) return body?.(pen, area)
    if (body === undefined) return drawDetails(pen, { ...line(at.bodyY), rows: at.bodyRows }, details, cut, roomy)
    if (roomy && content.details !== undefined) {
      const list = Math.max(36, Math.floor(width * 0.42))
      drawDetails(pen, { x: x + list + 2, y: at.bodyY, columns: width - list - 2, rows: at.bodyRows }, details, cut, true)
      return body(pen, { ...area, columns: list })
    }
    // Under the body, in as many rows for every highlight, so that a row stays where it was clicked.
    const between = at.bodyRows >= LOOSE_FROM - 1 ? 1 : 0
    const wanted = Math.max(details.facts.length + 3, Math.floor(at.bodyRows / 3))
    const under = Math.max(0, Math.min(wanted, at.bodyRows >> 1, at.bodyRows - LIST_ROWS - between))
    drawDetails(pen, { x, y: at.bodyY + at.bodyRows - under, columns: width, rows: under }, details, cut, false)
    body(pen, { ...area, rows: at.bodyRows - under - (under > 0 ? between : 0) })
  }

  // ---- The bar ----

  function drawBar(frame: Frame, pen: Pen, at: Row, bar: Bar, chosenToo: boolean) {
    const { look } = pen
    const { icon, lead = [], field, note = [] } = bar
    const end = at.x + at.columns
    let x = pen.put(at.x, at.y, [{ text: icon === undefined ? "⚡ " : icon + ICON_GAP, tone: "hot", bold: true }])
    if (chosenToo && bar.chosen !== undefined) {
      x = 1 + pen.put(x, at.y, [{ text: ` ${bar.chosen} `, bold: true }], { bg: look.grey(0.14), width: end - x })
    }
    pen.put(at.x, at.y + 1, [{ text: "─".repeat(at.columns), tone: "rule" }], { width: at.columns })

    // A note that leaves too little for what's before it goes on the rule.
    const width = Math.min(inkWidth(note), at.columns)
    const beside = end - x - (width > 0 ? width + 2 : 0)
    const over = beside < Math.min(FIELD_LEAST, inkWidth(lead)) + (field ? FIELD_LEAST : 0)
    pen.put(end - width, at.y + (over ? 1 : 0), note, { width })
    const room = over ? end - x : beside
    if (field === undefined) return void pen.put(x, at.y, lead, { width: room })
    const from = pen.put(x, at.y, lead, { width: room - FIELD_LEAST })
    drawField(frame, pen, { x: from, y: at.y, columns: Math.max(1, x + room - from) }, field)
  }

  function drawField(frame: Frame, pen: Pen, at: Row, { text, cursor, ghost = "", rest = [] }: Field) {
    const start = scrollField(text, cursor, at.columns, fieldOffset)
    fieldOffset = start.hidden
    if (text === "") pen.put(at.x, at.y, [{ text: ghost, tone: "faint" }], { width: at.columns })
    else pen.put(at.x, at.y, [{ text: text.slice(start.from), bold: true }, ...rest], { width: at.columns, cut: true })
    frame.cursor = { x: at.x + widthOf(text.slice(0, cursor)) - fieldOffset, y: at.y, shape: "bar" }
  }

  // ---- The details ----

  function drawDetails(pen: Pen, area: Rect, details: Details, more: readonly Ink[], pictured: boolean) {
    detailsArea = area
    if (area.rows <= 0) return
    // With a row or two, the marks for more are beside the lines, else under them.
    const few = area.rows < 3
    let lines = detailLines(details, more, area.columns)
    const scrolls = lines.length > area.rows
    if (scrolls && few) lines = detailLines(details, more, area.columns - 3)
    const shown = scrolls && !few ? area.rows - 1 : area.rows
    const below = Math.max(0, lines.length - shown)
    detailsOffset = Math.min(detailsOffset, below)
    const bg = drawGround(pen, area, lines.length, details.why)
    lines.slice(detailsOffset, detailsOffset + shown).forEach((ink, row) => {
      pen.put(area.x, area.y + row, ink, { width: area.columns, bg })
    })
    if (scrolls) {
      const left = below - detailsOffset
      const last = area.y + area.rows - 1
      const arrows = `${detailsOffset > 0 ? "↑" : " "}${left > 0 ? "↓" : " "}`
      if (few) return void pen.put(area.x + area.columns - 2, last, [{ text: arrows, tone: "soft" }], { bg })
      return void pen.put(area.x, last, moreInk(detailsOffset, left, area.columns), { bg })
    }
    if (!pictured || details.picture === undefined) return
    // If all of it fits, it leaves room for facts that take more lines, so that it stays put as the highlight moves.
    const most = Math.max(lines.length, details.facts.length + 2)
    const above = most + 1 + pictureRows(details.picture, area.columns) <= area.rows ? most : lines.length
    const y = area.y + above + 1
    drawPicture(pen, { x: area.x, y, columns: area.columns, rows: area.y + area.rows - y }, details.picture)
  }

  function scroll(by: number): true {
    detailsOffset = Math.max(0, detailsOffset + by) // drawDetails stops it at the end
    return true
  }

  function click(at: { x: number; y: number }): boolean {
    const hit = hits.findLast(({ rect }) => inside(rect, at))
    if (hit === undefined) return false
    const now = performance.now()
    const again = hit.twice !== undefined && lastClick?.hit.twice?.of === hit.twice.of && now - lastClick.at < DOUBLE_CLICK_MS
    lastClick = again ? undefined : { hit, at: now }
    if (again) hit.twice!.press()
    else hit.press()
    return true
  }

  return {
    draw,
    keys(key) {
      const { mouse } = key
      if (matchesShortcut(key, "shift+down")) return scroll(1)
      if (matchesShortcut(key, "shift+up")) return scroll(-1)
      if (mouse?.action === "press" && mouse.button === "left") return click(mouse)
      if (mouse?.action === "scroll-down" && inside(detailsArea, mouse)) return scroll(1)
      if (mouse?.action === "scroll-up" && inside(detailsArea, mouse)) return scroll(-1)
      return false
    },
  }
}

/**
 * Which rows are whose, from the top: the line instead of a rail, the bar and its rule, the notices, the body, the
 * remark, the footer. If there's room, there are blank lines around them.
 */
function divideRows(rows: number, wanted: { top: boolean; notices: number; remark: number; under: boolean }) {
  const top = wanted.top ? 1 : 0
  const taken = (gap: number) => gap + top * (1 + gap) + 2 + gap + (wanted.notices > 0 ? gap : 0) + gap + 1 + gap
  const gap = rows - taken(1) - wanted.notices - wanted.remark >= LOOSE_FROM ? 1 : 0

  // The list comes first, then a line of everything else, then a few of the details, then the rest of the texts.
  let spare = Math.max(0, rows - taken(gap) - LIST_ROWS)
  const take = (count: number) => {
    const given = Math.min(count, spare)
    spare -= given
    return given
  }
  if (wanted.under) take(1)
  let noticeRows = take(Math.min(1, wanted.notices))
  let remarkRows = take(Math.min(1, wanted.remark))
  if (wanted.under) take(2)
  noticeRows += take(wanted.notices - noticeRows)
  remarkRows += take(wanted.remark - remarkRows)

  const barY = gap + top * (1 + gap)
  const noticeY = barY + 2 + gap
  const bodyY = noticeY + noticeRows + (noticeRows > 0 ? gap : 0)
  const footerY = Math.max(barY + 2, rows - 1 - gap)
  const bodyRows = Math.max(0, footerY - remarkRows - gap - bodyY)
  return { topY: gap, barY, noticeY, noticeRows, bodyY, bodyRows, remarkRows, footerY }
}

const remarkOf = ({ remark }: FrameContent): Ink[] => remark === undefined ? [] : [[{ text: remark, tone: "soft" }]]

/** Wrapped lines, in this many rows. The last one says so if there's more. */
function drawText(pen: Pen, at: Row, lines: readonly Ink[], rows: number) {
  lines.slice(0, rows).forEach((ink, row) => {
    const more = row === rows - 1 && rows < lines.length
    pen.put(at.x, at.y + row, more ? [...ink, { text: " …", tone: "dim" }] : ink, { width: at.columns })
  })
}

// ---- The details' lines ---------------------------------------------------------------

/** The facts, why there's no picture, and what was cut elsewhere: all that has to be readable at any size. */
function detailLines({ facts, why }: Details, more: readonly Ink[], columns: number): Ink[] {
  const width = Math.max(1, columns)
  const blocks: Ink[][] = [
    facts.flatMap((fact) => factLines(fact, width)),
    why ? wrapLine(layPath(why), width) : [],
    more.flatMap((ink) => wrapLine(ink, width)),
  ]
  return blocks.filter((block) => block.length > 0).flatMap((block, index) => index > 0 ? [[], ...block] : block)
}

function factLines({ label, ink = [] }: Fact, width: number): Ink[] {
  const value: Ink = ink.length > 0 ? layPath(ink) : [{ text: "—", tone: "faint" }]
  // A long value stays clear of the labels, unless that leaves too little for it.
  if (width < 3 * LABEL_COLUMNS) return wrapLine([{ text: `${label}  `, tone: "faint" }, ...value], width)
  const name: Span = { text: label.padEnd(LABEL_COLUMNS), tone: "faint" }
  const under: Span = { text: " ".repeat(LABEL_COLUMNS) }
  return wrapLine(value, width - LABEL_COLUMNS).map((line, row) => [row === 0 ? name : under, ...line])
}

// ---- The rail, or the line instead of it --------------------------------------------------

const STEP: Record<Step["state"], Span> = {
  done: { text: "✓", tone: "soft" }, now: { text: "●", tone: "hot" }, next: { text: "○", tone: "faint" },
}

/** Values are quiet, unless they have a tone of their own. */
const quietly = (ink: Ink): Ink => ink.map((span) => ({ ...span, tone: span.tone ?? "dim" }))

function drawRail(pen: Pen, rect: Rect, brandY: number, y: number, rail: readonly Section[]) {
  const { look } = pen
  const ground = look.grey(0.045)
  pen.fill(rect, ground)
  const [x, width] = [rect.x + 2, rect.columns - 4]
  pen.put(x, brandY, BRAND, { bg: ground })
  drawCue(pen, { x, y: brandY + 1, columns: width }, ground) // beside the bar's rule, where the rail has nothing

  type Line = (y: number) => void
  const entry = (icon: Span, name: string, right: string, chosen: boolean, press?: () => void): Line => (y) => {
    const bg = chosen ? look.grey(0.14) : ground
    const row = { x: rect.x + 1, y, columns: rect.columns - 2, rows: 1 }
    pen.fill(row, bg)
    const left: Ink = [icon, { text: ICON_GAP }, { text: name, tone: chosen ? "text" : "soft", bold: chosen }]
    pen.put(x, y, left, { bg, width: width - widthOf(right) - 1 })
    pen.put(x + width - widthOf(right), y, [{ text: right, tone: chosen ? "soft" : "faint" }], { bg })
    if (press) pen.hit(row, press)
  }
  const sections = rail.map((section): { heading: Line; rows: Line[] } => ({
    heading: (y) => void pen.put(x, y, [{ text: section.heading, tone: "title", bold: true }], { bg: ground, width }),
    rows: "entries" in section
      ? section.entries.map(({ icon, name, count, keys, chosen = false, press }) =>
        entry(icon, name, keys ? keyLabel(keys) : count?.toString() ?? "", chosen, press))
      : section.steps.flatMap(({ name, value, state, press }) => [
        entry(STEP[state], name, "", state === "now", press),
        ...(value && value.length > 0 ? [(y: number) => {
          pen.put(x + ICON_COLUMNS, y, quietly(value), { bg: ground, width: width - ICON_COLUMNS })
          if (press) pen.hit({ x: rect.x + 1, y, columns: rect.columns - 2, rows: 1 }, press)
        }] : []),
      ]),
  }))
  // In a low pane, first the blank lines go, then the headings, then the last rows.
  const room = rect.rows - y
  const rowCount = sections.reduce((sum, { rows }) => sum + rows.length, 0)
  const headed = rowCount + sections.length <= room
  const spaced = rowCount + 2 * sections.length - 1 <= room
  const rows = sections.flatMap(({ heading, rows }, index): (Line | undefined)[] =>
    [...(spaced && index > 0 ? [undefined] : []), ...(headed ? [heading] : []), ...rows])
  rows.slice(0, room).forEach((row, index) => row?.(y + index))
}

/** Without a rail: the launcher's name and its cue, and the rail's keys, or its steps as far as they've come. */
function drawTop(pen: Pen, at: Row, rail: readonly Section[]) {
  const ways = rail.flatMap((section) => "entries" in section ? section.entries.filter(({ keys }) => keys !== undefined) : [])
  const steps = rail.flatMap((section) => "steps" in section ? section.steps : [])
    .filter(({ state, implied }) => state !== "next" && !implied)
  const joined = (parts: Ink[], between: Span): Ink => parts.flatMap((part, index) => index > 0 ? [between, ...part] : part)
  const pressed = (ink: Ink, press?: () => void): Ink => press ? ink.map((span) => ({ ...span, press })) : ink
  const way = ({ keys, name, short = name, press }: Entry, named: boolean): Ink =>
    pressed([{ text: keyLabel(keys!), tone: "soft" }, ...(named ? [{ text: ` ${short}`, tone: "dim" } as const] : [])], press)
  const crumb = ({ name, value, state, press }: Step, whole: boolean): Ink => state === "now" || !value?.length
    ? pressed([{ text: name, tone: "soft", bold: true }], press) : pressed(quietly(whole ? value : lastParts(value)), press)

  // The fullest that fits, rather without the launcher's name than shorter.
  const named = (all: boolean) => joined(ways.map((entry) => way(entry, all)), { text: all ? "   " : "  " })
  const crumbs = (list: readonly Step[], whole: boolean) =>
    joined(list.map((step) => crumb(step, whole)), { text: " › ", tone: "faint" })
  const choices = steps.length === 0 ? [named(true), named(false)]
    : [crumbs(steps, true), ...steps.map((_, from) => crumbs(steps.slice(from), false))]
  const said = choices.find((ink) => inkWidth(ink) <= at.columns) ?? choices.at(-1)!
  const width = Math.min(inkWidth(said), at.columns)
  pen.put(at.x + at.columns - width, at.y, said, { width })
  if (width + inkWidth(BRAND) + 2 > at.columns) return
  const x = 2 + pen.put(at.x, at.y, BRAND)
  drawCue(pen, { x, y: at.y, columns: at.x + at.columns - width - 2 - x })
}

/** If there's too little room, the branch is cut, as the commit alone tells versions apart. */
function drawCue(pen: Pen, { x, y, columns }: Row, bg?: Rgb) {
  if (cue === undefined || columns < CUE_LEAST) return
  const commit: Span = { text: ` ${cue.commit}`, tone: "faint" }
  const end = pen.put(x, y, [{ text: cue.branch, tone: "faint" }], { bg, width: columns - widthOf(commit.text) })
  pen.put(end, y, [commit], { bg })
}

/** A path's last part: `~/code/api` is `api`. */
const lastParts = (ink: Ink): Ink => ink.map((span) => span.path ? { ...span, text: span.text.replace(/^.*\/(?=.)/, "") } : span)

// ---- The footer ---------------------------------------------------------------------------

function drawFooter(pen: Pen, at: Row, enter: Ink, hints: readonly Hint[]) {
  const whole: Ink = enter.length > 0 ? [{ text: `↵${ICON_GAP}`, tone: "hot", bold: true }, ...enter] : []
  const path = inkWidth(whole.filter((span) => span.path))
  const sentence = layPath(whole, inkWidth(whole) - Math.max(0, path - PATH_COLUMNS))
  const wanted = inkWidth(sentence)
  let shown = [...hints]
  // The sentence comes first; one hint may cut its end, but not to a few letters.
  while (shown.length > 0) {
    const left = at.columns - inkWidth(hintsInk(shown)) - 3
    if (wanted <= left || (shown.length === 1 && (wanted === 0 || left >= SENTENCE_LEAST))) break
    const least = Math.min(...shown.map(({ keep }) => keep))
    shown = shown.filter(({ keep }) => keep !== least)
  }
  const right = hintsInk(shown)
  const width = Math.min(inkWidth(right), at.columns)
  pen.put(at.x + at.columns - width, at.y, right, { width })
  pen.put(at.x, at.y, sentence, { width: at.columns - width - (width > 0 ? 2 : 0) })
}

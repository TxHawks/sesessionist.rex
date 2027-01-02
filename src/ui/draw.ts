// Drawing in the launcher's colours: tones, lines of text that know what gives way, rows of a list, pictures of layouts.
// Nothing here knows where things go on the screen: that's src/ui/frame.ts.
//
// Text is Ink: spans with a tone, which says what they are ("place", "branch") or how much they matter ("dim"), never a
// colour. The colours come from the terminal's own background, so that a light theme works too.
import { clusterAt, clusterEnd, clusterWidth, createCanvas, drawCanvas, fill, scrollIntoView, text, widthOf, wrap } from "tui"
import type { Frame, Rect, StyleInput } from "tui"
import type { Category } from "../catalog/rows.ts"
import type { LayoutNode, Tab } from "../types.ts"

// ---- Colour -------------------------------------------------------------------

/** 0xrrggbb. */
export type Rgb = number

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  const channel = (shift: number) => {
    const start = (from >> shift) & 0xff
    return Math.round(start + (((to >> shift) & 0xff) - start) * amount) << shift
  }
  return channel(16) | channel(8) | channel(0)
}

/** Hues of even lightness, which HSL doesn't have: lightness 0–1, chroma about 0–0.2, hue in degrees. */
function oklch(lightness: number, chroma: number, hue: number): Rgb {
  const a = chroma * Math.cos((hue * Math.PI) / 180)
  const b = chroma * Math.sin((hue * Math.PI) / 180)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const channel = (linear: number) => {
    const value = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055
    return Math.round(Math.max(0, Math.min(1, value)) * 255)
  }
  return (channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) << 16) |
    (channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) << 8) |
    channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
}

const hex = (color: Rgb): `#${string}` => `#${color.toString(16).padStart(6, "0")}`

/**
 * What a text is, or how much it matters. `hot` is the launcher itself, `live` is what runs, `wrong` is a problem, and
 * `refused` a row that can't be chosen. A `title` is over a group. `place`, `layout` and `branch` are for the names of a
 * folder, a layout, and a branch or worktree. `onHot` is for text on a ground of `hot`. A Category is for the word that says
 * it, on home.
 */
export type Tone = "strong" | "text" | "soft" | "dim" | "faint" | "rule" | "title" | "hot" | "onHot" | "live" | "wrong" | "refused" |
  "place" | "layout" | "branch" | Category

export interface Look extends Record<Tone, Rgb> {
  ground: Rgb
  /** A step from the ground (0) to the ink (1): every neutral surface is one. */
  grey: (amount: number) => Rgb
  /** What the filter matched. */
  match: Rgb
  /** What a shadow fades to. */
  shadow: Rgb
  /** The quiet colour of a language's icon. */
  hue: (degrees: number) => Rgb
  /** The highlighted row, and the tones that change in it. */
  pick: Rgb
  picked: Partial<Record<Tone, Rgb>>
  /** A row that makes something new, and the same highlighted. */
  fresh: Rgb
  freshPick: Rgb
  /** What can't be chosen: its details, and its row if that's highlighted. */
  wrongGround: Rgb
}

// The launcher's own colours: a bee's honey and its shades, and the white, the slate and the blue sheen of its wings.
const [HONEY, BARK] = [0xffc400, 0x956600]
const [WING, VEIN, SHEEN] = [0xeef0ee, 0x969ca6, 0x217bff]

/** `background` is the terminal's, or null if it hasn't said: then it's taken to be dark. */
function lookOf(background: string | null): Look {
  const ground = background === null ? 0x17181c : Number.parseInt(background.slice(1), 16)
  const light = (((ground >> 16) & 255) * 0.3 + ((ground >> 8) & 255) * 0.59 + (ground & 255) * 0.11) / 255
  const dark = light < 0.5
  const ink = dark ? WING : 0x17191d
  const grey = (amount: number) => mix(ground, ink, amount)
  // On a light ground, honey can't be read.
  const honey = dark ? HONEY : BARK
  const wrong = dark ? 0xf2594b : 0xb3261e
  const pick = mix(ground, VEIN, dark ? 0.2 : 0.22)
  const name = dark ? mix(VEIN, WING, 0.45) : 0x4a505a
  const onPick = mix(pick, ink, 0.8)
  // What bees fly to, for home's categories: leaves, water, lavender and clover. Only the hue differs, so that none stands
  // out. It's about 40° or more from those with a meaning: red (28), honey (87) and the branches' blue (258). With these
  // values, they're also four colours in a terminal with 256, and the same grey in one with 16.
  const categories = (lightness: number): Record<Category, Rgb> => ({
    running: oklch(lightness, 0.05, 130), project: oklch(lightness, 0.05, 200),
    preset: oklch(lightness, 0.05, 300), adhoc: oklch(lightness, 0.05, 350),
  })
  return {
    ground, grey, shadow: 0x000000, hot: honey, onHot: dark ? ground : 0xffffff, match: honey, live: honey, pick,
    picked: { text: ink, soft: onPick, dim: onPick, faint: onPick, ...categories(dark ? 0.74 : 0.51) },
    fresh: mix(ground, honey, dark ? 0.15 : 0.12), freshPick: mix(ground, honey, dark ? 0.3 : 0.26),
    wrong, refused: mix(ground, wrong, dark ? 0.72 : 0.85), wrongGround: dark ? mix(ground, 0x6e0c08, 0.26) : mix(ground, wrong, 0.07),
    hue: (degrees) => mix(oklch(dark ? 0.72 : 0.53, 0.07, degrees), grey(0.5), 0.3),
    strong: ink, text: grey(0.9), soft: grey(0.72), dim: grey(dark ? 0.56 : 0.64), faint: grey(dark ? 0.44 : 0.54), rule: grey(0.15),
    title: dark ? mix(ground, honey, 0.58) : honey,
    place: name, layout: name, branch: dark ? mix(VEIN, SHEEN, 0.16) : 0x49566f,
    ...categories(dark ? 0.67 : 0.54),
  }
}

// ---- Text ---------------------------------------------------------------------

export interface Span {
  text: string
  /** Default "text". */
  tone?: Tone
  /** Instead of a tone, for a language's icon: see Look. */
  hue?: number
  bold?: boolean
  /** Fainter than its tone, as a path's parents are. */
  faded?: true
  /** The filter matched it. See markMatches. */
  matched?: true
  /**
   * It's a path, or a part of one: its parents are fainter than its end. Where a line has no room for it, its first
   * parts go: `…/pkgs/theme`. At most one path in a line.
   */
  path?: true
  /** A click on it does this. */
  press?: () => void
}
/** One line of text. */
export type Ink = readonly Span[]

export const inkWidth = (ink: Ink): number => ink.reduce((width, span) => width + widthOf(span.text), 0)

/** `line` in rows of at most `width` cells, broken at spaces where possible, but not at U+00A0. An empty line is one row. */
export function wrapLine<S extends { text: string }>(line: readonly S[], width: number): S[][] {
  const clean = line.map((span) => ({ ...span, text: span.text.replace(/[^\S\u00a0]/g, " ") })) // tabs, too
  const rows: S[][] = []
  let at = 0 // where the next row starts in the whole text
  const whole = clean.map((span) => span.text).join("")
  for (const row of whole === "" ? [""] : wrap(whole, width)) {
    // wrap() drops the spaces it breaks at.
    while (at < whole.length && !whole.startsWith(row, at)) at++
    rows.push(slice(clean, at, at + row.length).map((span) => ({ ...span, text: span.text.replaceAll("\u00a0", " ") })))
    at += row.length
  }
  return rows
}

function slice<S extends { text: string }>(line: readonly S[], from: number, to: number): S[] {
  const cut: S[] = []
  let start = 0
  for (const span of line) {
    const part = span.text.slice(Math.max(0, from - start), Math.max(0, to - start))
    if (part !== "") cut.push({ ...span, text: part })
    start += span.text.length
  }
  return cut
}

/** `line` with the characters at `offsets` in its whole text marked as matched (src/catalog/filter.ts, src/folders/finder.ts). */
export function markMatches<S extends { text: string; matched?: true }>(
  line: S[], offsets: ReadonlySet<number> = new Set(),
): S[] {
  if (offsets.size === 0) return line
  const marked: S[] = []
  let start = 0
  for (const span of line) {
    for (let at = 0; at < span.text.length;) {
      const end = clusterEnd(clusterAt(span.text, at)) // an accent isn't drawn apart from its letter
      let matched = false
      for (let unit = at; unit < end; unit++) matched ||= offsets.has(start + unit)
      const text = span.text.slice(at, end)
      const last = marked.at(-1)
      if (at > 0 && last!.matched === (matched || undefined)) last!.text += text
      else marked.push({ ...span, text, ...(matched && { matched }) })
      at = end
    }
    start += span.text.length
  }
  return marked
}

/** The line's path without the first parts that don't fit in `width`, and with its parents marked. */
export function layPath(line: Ink, width = Infinity): Ink {
  const first = line.findIndex((span) => span.path)
  if (first < 0) return line
  let end = first
  while (line[end]?.path) end++
  const spans: Span[] = line.slice(first, end)
  const path = spans.map((span) => span.text).join("")
  const room = width - inkWidth(line) + widthOf(path)
  let from = 0
  while (widthOf(path.slice(from)) + (from > 0 ? 1 : 0) > room) {
    const next = path.indexOf("/", from + 1)
    if (next < 0) break
    from = next
  }
  const leaf = Math.max(from, Math.min(path.length - 1, path.lastIndexOf("/", path.length - 2) + 1))
  return [
    ...line.slice(0, first),
    ...(from > 0 ? [{ ...spans[0]!, text: "…", faded: true } as Span] : []),
    ...slice(spans, from, leaf).map(({ bold, ...span }): Span => ({ ...span, faded: true })), ...slice(spans, leaf, path.length),
    ...line.slice(end),
  ]
}

/**
 * Where typed text starts so that its cursor is in view in `columns` cells: `from` which character, and how many cells
 * are `hidden` before it. `hidden` is also what to pass the next time.
 */
export function scrollField(text: string, cursor: number, columns: number, hidden: number): { from: number; hidden: number } {
  const column = widthOf(text.slice(0, cursor))
  const wanted = scrollIntoView(hidden, column, columns, widthOf(text) + 1)
  // Start at a whole character, never in the middle of a wide one.
  let from = 0
  let passed = 0
  while (passed < wanted) {
    const cluster = clusterAt(text, from)
    passed += clusterWidth(cluster)
    from = clusterEnd(cluster)
  }
  return passed > column ? { from: cursor, hidden: column } : { from, hidden: passed }
}

// ---- The pen --------------------------------------------------------------------

export interface PutOptions {
  /** The cells it has. Default: up to the edge of the screen. */
  width?: number
  /** What's under it. Default: the ground. */
  bg?: Rgb
  /** It's in the highlighted row. */
  picked?: boolean
  /** Just cut off what doesn't fit, without a …: for typed text, which scrolls. */
  cut?: boolean
}

/** Where a click lands, and what it does. */
export interface Hit { rect: Rect; press: () => void; twice?: DoubleClick }
/** What a second click on the same thing does, wherever that is by then. `of` says which thing it is. */
export interface DoubleClick { of: string; press: () => void }

export interface Pen {
  look: Look
  fill: (rect: Rect, bg: Rgb) => void
  /** One line. If it's too wide, its path gives way, then its end, to a …. Returns the column after it. */
  put: (x: number, y: number, ink: Ink, options?: PutOptions) => number
  /** A click in `rect` calls `press`, and a second one `twice`. Of overlapping ones, the last wins. */
  hit: (rect: Rect, press: () => void, twice?: DoubleClick) => void
  /** Boxes in half-cell pixels, two in each cell and about square, on a ground of `bg`. */
  boxes: (rect: Rect, bg: Rgb, boxes: readonly Box[], color: Rgb) => void
  /** Move the colours of what's drawn in `rect` with a pen toward `to`, by an `amount` from 0 to 1. */
  fade: (rect: Rect, to: Rgb, amount: number) => void
  /**
   * A pen for what moves in and out of `rect`: outside, nothing is drawn or can be clicked, except that boxes aren't cut.
   */
  within: (rect: Rect) => Pen
}

/** In half-cell pixels, from the top left of what it's drawn in. */
interface Box { x: number; y: number; width: number; height: number }

const canvas = createCanvas("blocks")

const overlap = (a: Rect, b: Rect): Rect => {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)]
  return {
    x, y, columns: Math.max(0, Math.min(a.x + a.columns, b.x + b.columns) - x), rows: Math.max(0, Math.min(a.y + a.rows, b.y + b.rows) - y),
  }
}

/** `hits` gets the places to click, in the order they're drawn. */
export function createPen(frame: Frame, hits: Hit[]): Pen {
  return penIn(frame, hits, lookOf(frame.background), frame.rect, frame.rect.columns)
}

/**
 * Draws in `bounds` only. What goes on after the column `edge` ends in a …, and what goes on after the bounds is cut off.
 */
function penIn(frame: Frame, hits: Hit[], look: Look, bounds: Rect, edge: number): Pen {
  const colour = ({ tone = "text", hue, matched, faded }: Span, bg: Rgb, picked: boolean): Rgb => {
    if (matched) return look.match
    const shown = hue !== undefined ? look.hue(hue) : (picked ? look.picked[tone] : undefined) ?? look[tone]
    return faded ? mix(shown, bg, tone === "refused" ? 0.3 : 0.4) : shown // fainter, the red would be a grey in 256 colours
  }
  const pen: Pen = {
    look,
    fill(rect, bg) {
      const area = overlap(rect, bounds)
      if (area.columns > 0 && area.rows > 0) fill(frame.cells, area, frame.styles.style({ bg: hex(bg) }))
    },
    put(x, y, ink, { width = Infinity, bg = look.ground, picked = false, cut = false } = {}) {
      const room = Math.min(width, edge - x)
      if (room <= 0 || y < bounds.y || y >= bounds.y + bounds.rows) return x
      const line: readonly Span[] = layPath(ink, room)
      const fits = cut || inkWidth(line) <= room
      const end = x + (fits ? room : room - 1)
      const clip = (to: number) => overlap({ x, y, columns: to - x, rows: 1 }, bounds)
      const [shown, whole] = [clip(end), clip(x + room)]
      let style: StyleInput = {}
      for (const span of line) {
        if (x >= end) break
        const start = x
        style = { fg: hex(colour(span, bg, picked)), bg: hex(bg), bold: span.bold ?? false, underline: span.matched ?? false }
        x = text(frame, x, y, span.text, style, shown)
        if (span.press) pen.hit({ x: start, y, columns: x - start, rows: 1 }, span.press)
      }
      return fits ? x : text(frame, Math.min(x, end), y, "…", style, whole)
    },
    hit(rect, press, twice) {
      const area = overlap(rect, bounds)
      if (area.columns > 0 && area.rows > 0) hits.push({ rect: area, press, twice })
    },
    boxes(rect, bg, boxes, color) {
      canvas.resize(rect.columns, rect.rows)
      canvas.clear(bg)
      for (const { x, y, width, height } of boxes) canvas.rect(x, y, width, height, color)
      drawCanvas(frame, rect, canvas)
    },
    fade(rect, to, amount) {
      const { cells, styles } = frame
      const faded = new Map<number, number>() // a style's faded one
      for (let y = Math.max(0, rect.y); y < Math.min(cells.rows, rect.y + rect.rows); y++) {
        for (let x = Math.max(0, rect.x); x < Math.min(cells.columns, rect.x + rect.columns); x++) {
          const at = y * cells.columns + x
          const id = cells.styles[at]!
          let style = faded.get(id)
          if (style === undefined) {
            const attributes = styles.attributes[id]!
            style = styles.style({
              fg: hex(mix(styles.foregrounds[id]! & RGB, to, amount)),
              bg: hex(mix(styles.backgrounds[id]! & RGB, to, amount)),
              bold: (attributes & BOLD) !== 0, underline: (attributes & UNDERLINE) !== 0,
            })
            faded.set(id, style)
          }
          cells.styles[at] = style
        }
      }
    },
    within: (rect) => penIn(frame, hits, look, overlap(rect, bounds), Infinity),
  }
  return pen
}

// How tui keeps a style's attributes and colours. All that's drawn with a pen has colours of its own.
const [BOLD, UNDERLINE, RGB] = [1, 8, 0xffffff]

// ---- Icons ------------------------------------------------------------------------

/** Escapes, because the private-use glyphs are invisible in many editors. Home's are in src/catalog/rows.ts. */
export const ICONS = { folder: "\u{f07b}", layout: "\u{f009}", branch: "\u{f418}", plus: "\u{f067}" }
/** An icon's cell and the blanks after it. Terminals draw many icons wider than their cell. */
export const ICON_COLUMNS = 3
export const ICON_GAP = " ".repeat(ICON_COLUMNS - 1)

// ---- Rows of a list ---------------------------------------------------------------

export interface RowInk {
  icon?: Span
  /**
   * What kind of row it is, before the name, and never bold. The names line up if all rows' kinds are equally wide. In a
   * narrow list, they all go, so that there's room for the names.
   */
  kind?: Span
  name: Ink
  /** A few dim words flush right. They give way to the name. */
  note?: Ink
  /** A part of the note says nothing, as of "3 worktrees". So it's left out rather than cut. */
  noteWhole?: boolean
  /** Flush right after them, and always there: ✕. */
  mark?: Span
  /** It can't be chosen, so all of it is red. */
  refused?: boolean
  /** It makes something new, so it has a ground of its own. */
  fresh?: boolean
}

/** The fewest cells in which a cut note still says something. */
const NOTE_LEAST = 8
/** The fewest cells for a name, and the ✕ after it, beside the row's kind. */
const NAME_LEAST = 20

/** One row, in the whole width of `rect`. The highlighted one has a ground and a mark of its own. */
export function drawRow(pen: Pen, rect: Rect, row: RowInk, picked: boolean): void {
  const { look } = pen
  const { icon, kind, name, note = [], noteWhole = false, mark, refused = false, fresh = false } = row
  const bg = picked ? refused ? look.wrongGround : fresh ? look.freshPick : look.pick : fresh ? look.fresh : look.ground
  pen.fill(rect, bg)
  if (picked) pen.put(rect.x, rect.y, [{ text: "▌", tone: refused ? "wrong" : "hot" }], { bg })
  const inked = (ink: Ink): Ink => refused ? ink.map((span): Span => ({ ...span, tone: picked ? "wrong" : "refused" })) : ink
  const [x, columns] = [rect.x + 1, rect.columns - 2]
  const kinds = kind && columns - ICON_COLUMNS - widthOf(kind.text) >= NAME_LEAST // the same for every row, whatever else is in it
  const left: Ink = [
    ...(icon ? [...inked([icon]), { text: ICON_GAP }] : []),
    ...(kinds ? inked([{ ...kind, bold: false, faded: refused || undefined }]) : []), ...inked(name),
  ]
  const markWidth = mark ? widthOf(mark.text) + 1 : 0
  const room = columns - inkWidth(left) - 2 - markWidth
  const noteWidth = inkWidth(note) <= room ? inkWidth(note) : room >= NOTE_LEAST && !noteWhole ? room : 0
  pen.put(x, rect.y, left.map((span) => ({ ...span, bold: span.bold ?? picked })), { width: columns - markWidth, bg, picked })
  if (noteWidth > 0) pen.put(x + columns - markWidth - noteWidth, rect.y, inked(note), { width: noteWidth, bg, picked })
  if (mark) pen.put(x + columns - markWidth + 1, rect.y, [mark], { bg, picked })
}

/**
 * What `lines` of details are drawn on, in `rect`. If `why` says that something's wrong, that's a ground of its own, a column
 * wider on both sides.
 */
export function drawGround(pen: Pen, rect: Rect, lines: number, why: Ink = []): Rgb {
  if (!why.some(({ tone }) => tone === "wrong")) return pen.look.ground
  pen.fill({ x: rect.x - 1, y: rect.y, columns: rect.columns + 2, rows: Math.min(rect.rows, lines) }, pen.look.wrongGround)
  return pen.look.wrongGround
}

// ---- Pictures of layouts ------------------------------------------------------------

/** A session's tabs, as they'd look. */
export interface Picture {
  tabs: readonly Tab[]
  /** It runs. */
  live?: boolean
  /** The session's name. */
  title?: string
  /** The name is being typed, so it stands out. */
  typed?: boolean
  /** What the first pane's prompt says: where it is. */
  prompt: Ink
}

/** Where a tab's panes are in `area`, one unit apart. */
function paneBoxes(node: LayoutNode, area: Box): Box[] {
  if (!("split" in node)) return [area]
  const share = (whole: number) => Math.max(1, Math.round((whole - 1) * (node.ratio ?? 0.5)))
  if (node.split === "columns") {
    const width = share(area.width)
    return [...paneBoxes(node.first, { ...area, width }),
      ...paneBoxes(node.second, { ...area, x: area.x + width + 1, width: Math.max(1, area.width - 1 - width) })]
  }
  const height = share(area.height)
  return [...paneBoxes(node.first, { ...area, height }),
    ...paneBoxes(node.second, { ...area, y: area.y + height + 1, height: Math.max(1, area.height - 1 - height) })]
}

const paneCount = (node: LayoutNode): number => "split" in node ? paneCount(node.first) + paneCount(node.second) : 1

export const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`

/** "2 tabs, 4 panes" */
export const layoutSize = (tabs: readonly Tab[]): string =>
  `${plural(tabs.length, "tab")}, ${plural(tabs.reduce((panes, { layout }) => panes + paneCount(layout), 0), "pane")}`

/** "2 run", or its number alone. */
const tabName = ({ label }: Tab, index: number): string => label ? `${index + 1} ${label}` : String(index + 1)

const PICTURE_COLUMNS = 84
const PANES_LEAST = 4
const SMALL = { columns: 24, rows: 5, most: 3 }

const panesRows = (columns: number): number => Math.round(Math.min(columns, PICTURE_COLUMNS) * 0.27)

/** How many rows all of a picture takes. */
export const pictureRows = ({ tabs }: Picture, columns: number): number =>
  1 + panesRows(columns) + (tabs.length > 1 ? 1 + SMALL.rows : 0)

/**
 * The first tab's panes at their real proportions under a bar with the tabs, then up to three other tabs, small. Only as
 * much of it as `rect` has rows for, which can be nothing.
 */
export function drawPicture(pen: Pen, rect: Rect, { tabs, live, title = "", typed = false, prompt }: Picture): void {
  const { look } = pen
  const columns = Math.min(rect.columns, PICTURE_COLUMNS)
  const others = tabs.slice(1, 1 + SMALL.most)
  const smaller = others.length > 0 && rect.rows - 1 - (SMALL.rows + 1) >= PANES_LEAST ? SMALL.rows + 1 : 0
  const rows = Math.min(panesRows(columns), rect.rows - 1 - smaller)
  if (rows < PANES_LEAST || columns < 16) return

  const edge = look.grey(0.085)
  const pane = look.grey(0.055)
  const panes = (at: Rect, layout: LayoutNode): Box[] => {
    const boxes = paneBoxes(layout, { x: 1, y: 1, width: at.columns - 2, height: at.rows * 2 - 2 })
    pen.boxes(at, edge, boxes, pane)
    return boxes
  }

  pen.fill({ ...rect, columns, rows: 1 }, edge)
  const end = rect.x + columns - 1
  let x = rect.x + 1
  tabs.forEach((tab, index) => {
    const first = index === 0
    const name: Span = { text: ` ${tabName(tab, index)} `, tone: first ? "text" : "dim", bold: first }
    x = pen.put(x, rect.y, [name], { bg: look.grey(first ? 0.24 : 0.13), width: end - x }) + 1
  })
  const room = end - x - 1
  if (title && room > 8) {
    const width = Math.min(room, widthOf(title))
    pen.put(end - width, rect.y, [{ text: title, tone: typed ? "strong" : "dim", bold: typed }], { bg: edge, width })
  }

  const [first] = tabs
  const big = { x: rect.x, y: rect.y + 1, columns, rows }
  panes(big, first!.layout).forEach((box, index) => {
    const top = Math.ceil(box.y / 2)
    const lines: Ink[] = index > 0 ? [[{ text: "❯", tone: "faint" }]]
      : [prompt, [{ text: "❯ ", tone: live ? "live" : "soft" }, { text: "█", tone: "dim" }]]
    // Only whole cells of the pane, and of the picture: many panes don't all fit.
    const end = Math.min(big.rows - 1, Math.floor((box.y + box.height) / 2))
    lines.slice(0, Math.max(0, end - top)).forEach((line, row) => {
      pen.put(big.x + box.x + 1, big.y + top + row, line, { width: box.width - 2, bg: pane })
    })
  })

  if (smaller === 0) return
  const width = Math.min(SMALL.columns, Math.floor((columns - 2 * (others.length - 1)) / Math.max(2, others.length)))
  others.forEach((tab, index) => {
    const at = { x: rect.x + index * (width + 2), y: big.y + rows + 1, columns: width, rows: SMALL.rows }
    const [first] = panes(at, tab.layout)
    pen.put(at.x + 2, at.y + 1, [{ text: tabName(tab, index + 1), tone: "dim" }], { bg: pane, width: first!.width - 2 })
  })
}

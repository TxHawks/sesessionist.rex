// A look into the highlighted folder, for the folder screen (src/ui/folders.ts): what it is, what's in it and how its README
// starts. Beside the columns it's drawn here; in a narrow pane its facts go into the frame's details.
import type { Rect } from "tui"
import type { Finder } from "../folders/finder.ts"
import { resolveSource } from "../launch/paths.ts"
import { ICONS, ICON_GAP, drawGround, inkWidth, layPath, plural, wrapLine } from "./draw.ts"
import type { Ink, Pen, Span } from "./draw.ts"
import { moreInk } from "./frame.ts"
import type { Fact } from "./frame.ts"

export interface Subject {
  path: string
  /** It isn't there yet. */
  isNew: boolean
  /** The rest of the screen doesn't have all of its path. */
  cut: boolean
  /** What to say about it besides what it is. */
  more: readonly Ink[]
  /** Show what's hidden in it. */
  hidden: boolean
  /** Go into it, to a folder in it. Several can look the same, so `nth` counts those before it that do. */
  enter: (shown: string, nth: number) => void
}

interface Line { ink: Ink; press?: () => void }

const README_LINES = 5
/** Below this many rows, what's in the folder needs them all. */
const README_FROM = 12
/** Below this many, there's no line that says there's more. */
const MARK_FROM = 3
const FILE_ICON = "\u{f15b}"

export function createPreview(finder: Finder, home: string) {
  let of: string | undefined
  let readme: string[] = []
  let offset = 0

  /** Its branch, its language, and how much is in it, as far as they're known. */
  function factsOf(path: string): { branch: Ink; kind: Ink; counts: Ink } {
    const { git, kind, folders, files, more, guarded } = finder.glance(path)
    const count = ({ length }: readonly string[], one: string) => more ? `${length}+ ${one}s` : plural(length, one)
    return {
      branch: git?.label ? [{ text: git.label, tone: "branch" }] : [],
      kind: kind ? [{ text: kind.name, tone: "dim" }] : [],
      counts: guarded ? [] : [{ text: `${count(folders, "folder")} · ${count(files, "file")}`, tone: "dim" }],
    }
  }

  /** Why nothing in it is shown. */
  function whyClosed(path: string): Ink | undefined {
    const { folders, files, guarded } = finder.glance(path)
    if (guarded) return [{ text: "macOS asks before this is read. Open it to look inside.", tone: "dim" }]
    if (folders.length + files.length > 0) return undefined
    const found = resolveSource(path, "/", home)
    return found.ok ? undefined : [{ text: found.reason, tone: "wrong" }]
  }

  /** Its name, what it is, and what else there is to say. */
  function top({ path, isNew, cut, more }: Subject, columns: number): Ink[] {
    const shown = finder.show(path)
    const whole: Span = { text: shown, tone: "strong", bold: true, path: true }
    const title: Ink = cut ? layPath([whole]) : [{ ...whole, text: shown.split("/").at(-1) || "/" }]
    if (isNew) return [title, ...more]
    const { branch, kind, counts } = factsOf(path)
    const line = joined([...branch, ...kind, ...counts])
    // On one line, unless that's too long.
    return [title, ...(inkWidth(line) <= columns ? [line] : [joined([...branch, ...kind]), counts]), ...more]
  }

  function contents({ path, hidden, enter }: Subject): Line[] {
    const { folders, files } = finder.glance(path)
    const isShown = (name: string) => hidden || !name.startsWith(".")
    const lines = [
      ...folders.flatMap((name, at): Line[] => !isShown(name) ? [] : [{
        ink: [{ text: ICONS.folder + ICON_GAP, tone: "dim" }, { text: name, tone: "soft" }],
        press: () => enter(name, folders.slice(0, at).filter((other) => other === name).length),
      }]),
      ...files.filter(isShown).map((name): Line => ({ ink: [{ text: FILE_ICON + ICON_GAP, tone: "faint" }, { text: name, tone: "dim" }] })),
    ]
    return lines.length > 0 ? lines : [{ ink: [{ text: "Empty", tone: "faint" }] }]
  }

  function draw(pen: Pen, rect: Rect, subject: Subject): void {
    const { path, isNew } = subject
    if (path !== of) {
      of = path
      offset = 0
      readme = isNew ? [] : finder.readme(path)
    }
    const wrapped = (inks: readonly Ink[]): Line[] =>
      inks.filter((ink) => ink.length > 0).flatMap((ink) => wrapLine(ink, rect.columns)).map((ink) => ({ ink }))
    const about = wrapped(top(subject, rect.columns))
    const why = isNew ? undefined : whyClosed(path)
    const under = isNew ? [] : why ? wrapped([why]) : contents(subject)
    const lines = under.length > 0 ? [...about, { ink: [] }, ...under] : about

    // The start of the README keeps its place at the bottom while the rest scrolls.
    const intro = why || rect.rows - about.length <= README_FROM ? [] : readme.slice(0, README_LINES)
    const room = rect.rows - (intro.length > 0 ? intro.length + 2 : 0)
    const marked = lines.length > room && room >= MARK_FROM
    const most = marked ? room - 1 : Math.min(room, lines.length)
    offset = Math.min(offset, lines.length - most)
    const bg = drawGround(pen, rect, lines.length, why)
    const put = (row: number, ink: Ink) => void pen.put(rect.x, rect.y + row, ink, { width: rect.columns, bg })
    lines.slice(offset, offset + most).forEach(({ ink, press }, row) => {
      put(row, ink)
      if (press) pen.hit({ ...rect, y: rect.y + row, rows: 1 }, press)
    })
    if (marked) {
      put(most, moreInk(offset, lines.length - offset - most, rect.columns))
    }
    if (intro.length === 0) return
    put(room + 1, [{ text: "README", tone: "title", bold: true }])
    intro.forEach((line, row) => {
      const title = /^#+\s*(.*)$/.exec(line)?.[1]
      put(room + 2 + row, [title === undefined ? { text: line, tone: "dim" } : { text: title, tone: "soft", bold: true }])
    })
  }

  return {
    draw,
    scroll(by: number): void {
      offset = Math.max(0, offset + by) // draw stops it at the end
    },
    /** The same for a pane without room beside the list. */
    facts({ path, isNew, more }: Subject): Fact[] {
      const { branch, kind, counts } = isNew ? { branch: [], kind: [], counts: [] } : factsOf(path)
      return [
        { label: "Folder", ink: [{ text: finder.show(path), tone: "place", path: true }] }, { label: "Git", ink: branch },
        { label: "Inside", ink: isNew ? more[0] : whyClosed(path) ?? joined([...kind, ...counts]) },
      ]
    },
  }
}

const joined = (parts: Ink): Ink => parts.flatMap((part, index) => index > 0 ? [{ text: " · ", tone: "faint" }, part] : [part])

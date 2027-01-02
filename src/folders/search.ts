// What a typed text means on the folder screen: the folders it finds and the new one it could make. `finder.ts` has the
// interface.
import { basename, dirname, join } from "node:path"
import { searchedFolder } from "../catalog/filter.ts"
import { createDestination } from "../launch/paths.ts"
import type { NewDirectory } from "../launch/paths.ts"
import { isDirectory, isTaken } from "./disk.ts"
import type { Disk, Folder } from "./disk.ts"
import type { Entry, Known } from "./known.ts"
import { LETTERS, LOOSE, MIDDLE, POINTS, WHOLE, WORD, fit, inOrder, literalFit, matchedIn, partOf } from "./names.ts"
import type { Closeness, Fit, Name } from "./names.ts"
import { strictly } from "./strict.ts"
import { isWithin, tidy } from "./written.ts"
import type { Written } from "./written.ts"

/** Where the user is, and what's typed there. */
export interface Spot { folder: string; text: string }

export interface Found {
  path: string
  /** Safe to draw: a name, the path from `from`, or a whole path. */
  shown: string
  /** Offsets in `shown` of what was typed, for `markMatches`. */
  matched: () => ReadonlySet<number>
  /**
   * The folder it was found from, level by level: the user's own, home for `~/…`, or `/`. Without it, it's from elsewhere.
   */
  from?: string
  /** See `Search`. */
  similar?: true
}

/** The folder that the typed text would make: `name` in `folder`. */
export type Creation =
  | { state: "new"; folder: string; name: string
      /** It's likelier meant than any folder that was found. */
      likely: boolean
      /** For createDirectory. If `folder` isn't there any more, that explains it. */
      row: NewDirectory }
  /** `name` is there already, maybe in another case. */
  | { state: "exists"; folder: string; name: string }
  /** The text ends in a slash. */
  | { state: "unnamed"; folder: string; name: "" }
  /**
   * No folder fits clearly enough to make one in: "No `typed` folder to create `name` in". Both are as typed, so sanitise
   * them: `typed` is all before the last slash, `name` what's after it, which is empty if the text ends in one.
   */
  | { state: "nowhere"; typed: string; name: string }

export interface Search {
  /** What was asked, without spaces around it. */
  spot: Spot
  /** Best first. Those with `from` are together, and so are the others. */
  folders: Found[]
  /** How many were found; `folders` has the best of them. */
  total: number
  /**
   * It's sure that nothing has the text as the rules want it (src/folders/strict.ts), and if there are folders, they're only
   * similar: a part can be anywhere in a name, or have other letters between its own.
   */
  similar?: true
  /** There are only similar ones so far. They aren't in `folders` while others may still be found, which would replace them. */
  held?: true
  /** Only while something is typed that could be a name. */
  creation?: Creation
}

/** A folder that fits, and what it takes to rank it and to mark what matched. */
interface Candidate {
  path: string
  shown: string
  /** How well its least close part fits. */
  close: number
  score: number
  /** Offsets from `offset` on. One is before it if the slash there was typed. */
  marks: { offset: number; matched: () => number[] }[]
}

/**
 * What's searched, by the rules in src/folders/strict.ts if it's `strict`. `clearly` leaves out what only a bit from the
 * middle of a word leads to.
 */
interface Asked extends Spot { hidden: boolean; strict?: boolean; clearly?: true }

/** What's typed for one name, and how well a name fits it. */
interface Wanted {
  text: string
  fit: (name: Name) => { close: Closeness; points: number; vague?: true; matched: () => number[] } | undefined
}

/** Best first. */
interface Both { here: Candidate[]; away: Candidate[] }

/** Less close than anything found. */
const NONE = 9
/** Of each level of a short path, this many folders are looked into. */
const MOST_PER_LEVEL = 40
const MOST_INSIDE = 60
const MOST_ELSEWHERE = 40
/** What's elsewhere mustn't push what's here out of sight. */
const MOST_ELSEWHERE_FIRST = 12

export interface SearchOptions { home: string; disk: Disk; known: Known; written: Written }

export function createSearch({ home, disk, known, written }: SearchOptions) {
  const byScore = (a: Candidate, b: Candidate) => b.score - a.score || (a.shown < b.shown ? -1 : 1)

  const isListed = (folder: Folder, typed: string, hidden: boolean) => hidden || !folder.hidden || typed.startsWith(".")

  function inside(at: Candidate, { text, fit }: Wanted, { hidden, clearly }: Asked): Candidate[] {
    const listing = disk.list(at.path)
    return (text === "" ? listing.folders : listing.unsorted).flatMap((folder) => {
      const { path, real, name } = folder
      const fits = isListed(folder, text, hidden) ? fit(name) : undefined
      if (!fits || fits.close === LOOSE || (clearly && fits.vague)) return []
      const often = known.rank(real)
      const score = fits.points + (often === undefined ? 0 : Math.max(0, 20 - often * 0.3)) -
        (name.shown.length - text.length) * 0.3
      return [{
        path, shown: `${at.shown}${name.shown}/`, close: Math.max(at.close, fits.close), score: at.score + score,
        marks: [...at.marks, { offset: at.shown.length, matched: fits.matched }],
      }]
    })
  }

  /** Where a typed path starts. */
  const startOf = (text: string, folder: string) => /^~(\/|$)/.test(text) ? home : text.startsWith("/") ? "/" : folder

  /**
   * What a path stands for, level by level: `ai-/gg/oo` is ai-foo/gogo/ohoh. Best first. If it ends in a slash, each folder
   * is followed by what's in it.
   */
  function levelByLevel(asked: Asked): Candidate[] {
    const { folder, text, strict = false } = asked
    const from = startOf(text, folder)
    const shown = from === folder ? "" : from === "/" ? "/" : "~/"
    const marks = strict && shown === "~/" ? [{ offset: 0, matched: () => [0] }] : []
    let level: Candidate[] = [{ path: from, shown, close: WHOLE, score: 0, marks }]
    let slash = /^~?\//.test(text)
    for (const typed of text.replace(/^~?(\/|$)/, "").split("/")) {
      const wanted = wantedName(typed.trim(), { strict, slash, inPath: true })
      slash = true
      if (wanted.text === "" || wanted.text === ".") continue
      level = wanted.text === ".." ? level.map(parentOf)
        : level.flatMap((at) => inside(at, wanted, asked)).sort(byScore).slice(0, MOST_PER_LEVEL)
    }
    if (text.endsWith("/")) {
      const all: Candidate[] = []
      const anything = wantedName("", { strict, slash, inPath: true })
      for (const at of level) {
        if (all.length < MOST_INSIDE) all.push(at, ...inside(at, anything, asked))
      }
      level = all.slice(0, MOST_INSIDE)
    }
    return level.map((at) => ({ ...at, shown: at.shown.replace(/(.)\/$/, "$1") }))
  }

  function parentOf(at: Candidate): Candidate {
    const path = dirname(at.path)
    return { ...at, path, shown: written.show(path).replace(/\/?$/, "/"), marks: [] }
  }

  /** The folder's own children that match a name, closest first. */
  function named({ folder, text, hidden, strict = false }: Asked): Candidate[] {
    const wanted = wantedName(text, { strict, slash: false, inPath: false })
    return disk.list(folder).folders.flatMap((child): Candidate[] => {
      const { path, name } = child
      const fits = isListed(child, text, hidden) ? wanted.fit(name) : undefined
      if (!fits) return []
      return [{ path, shown: name.shown, close: fits.close, score: fits.points, marks: [{ offset: 0, matched: fits.matched }] }]
    }).sort((a, b) => a.close - b.close || b.score - a.score)
  }

  /**
   * The folders that have the text's parts in their path, in order, best first: `v/fe` or `v fe` for ~/code/vex/fe, and
   * `v/` for what's in a v, and if it's strict, for the v itself. The last part is in the folder's own name.
   */
  function elsewhere({ folder, text, strict, clearly }: Asked): Candidate[] {
    const under = written.path(folder)
    const typed = text.split(/[/\s]+/)
    if (typed[0] === "" || typed[0] === "~") typed.shift()
    const parts = typed.map(partOf)
    if (parts.every(({ text }) => text === "") || parts.some(({ text }) => text === ".." || text === ".")) return []
    const own = parts.length - 1
    const found: Candidate[] = []
    const rank = ({ path, whole }: Entry, at: number) =>
      (at < known.used ? Math.max(0, 40 - at * 0.5) : 0) + (path !== under && isWithin(path, under) ? 12 : 0) - whole.shown.length * 0.4

    if (strict) {
      const { fit, matched } = strictly(text, text.includes("/"))
      known.entries.forEach((entry, at) => {
        const { path, whole: { shown }, searched } = entry
        const fits = fit(searched)
        if (!fits) return
        const marks = [{ offset: 0, matched: () => matched(searched) }]
        found.push({ path, shown, close: fits.close, score: rank(entry, at) + fits.points, marks })
      })
      return found.sort(byScore)
    }

    known.entries.forEach((entry, at) => {
      const { path, whole, names } = entry
      if (!parts.every((part) => whole[part.in].includes(part.text))) return
      const candidate: Candidate = { path, shown: whole.shown, close: WHOLE, score: rank(entry, at), marks: [] }
      let level = names.length - 1
      for (let nth = own; nth >= 0; nth--) {
        const part = parts[nth]!
        // What comes before a last slash is right above the folder.
        const fixed = nth === own || (nth === own - 1 && parts[own]!.text === "")
        let fits: Fit | undefined
        for (; level >= 0 && !fits; level--) {
          const { name, offset } = names[level]!
          fits = literalFit(name, part)
          if (clearly && fits?.vague) fits = undefined
          if (!fits && fixed) return
          if (!fits || part.text === "") continue
          candidate.close = Math.max(candidate.close, fits.close)
          candidate.score += POINTS[fits.close]
          const at = fits
          candidate.marks.push({ offset, matched: () => matchedIn(name, part, at) })
        }
        if (!fits) return
      }
      found.push(candidate)
    })
    if (found.length === 0 && text.length > 2) {
      // Then letters in order are enough, with others between them: `vfe` for ~/code/vex/fe.
      const part = partOf(text)
      known.entries.forEach((entry, at) => {
        const { path, whole } = entry
        if (!inOrder(whole, part)) return
        const marks = [{ offset: 0, matched: () => matchedIn(whole, part, { close: LETTERS }) }]
        found.push({ path, shown: whole.shown, close: LETTERS, score: rank(entry, at), marks })
      })
    }
    return found.sort(byScore)
  }

  /**
   * The folder that a path's last part would be made in, with the parts before it maybe short. Letters in order are enough
   * for one from here, but not for one elsewhere, where so much has them. Of parents that fit as well, it's the one that the
   * best folder is in that the whole text finds, or if none is, the best of the similar ones.
   */
  function parentFor(asked: Asked, found: Both, similar: () => Both): string | undefined {
    const { folder, text } = asked
    if (!text.includes("/")) return folder
    const head = text.slice(0, text.lastIndexOf("/"))
    if (/^~?\/*$/.test(head)) return startOf(text, folder)
    const parent: Asked = { ...asked, text: head, clearly: true }
    const isClear = ({ close }: Candidate) => close <= WORD
    const near = levelByLevel(parent)
    const far = near.some(isClear) ? [] : elsewhere(parent).filter(isClear)
    const fitting = far.length > 0 ? far : near.some(isClear) ? near.filter(isClear) : near
    const equal = new Set(fitting.filter(({ close }) => close === fitting[0]!.close).map(({ path }) => path))
    if (equal.size < 2 || text.endsWith("/")) return fitting[0]?.path
    const bestIn = ({ here, away }: Both) =>
      (far.length > 0 ? away : here).map(({ path }) => dirname(path)).find((path) => equal.has(path))
    return bestIn(found) ?? bestIn(similar()) ?? fitting[0]!.path
  }

  function creationOf(text: string, parent: string | undefined, likely: boolean): Creation | undefined {
    const cut = text.lastIndexOf("/")
    const name = text.slice(cut + 1).trim()
    if (["~", ".", ".."].includes(name)) return undefined
    if (parent === undefined) return { state: "nowhere", typed: text.slice(0, cut), name }
    if (name === "") return { state: "unnamed", folder: parent, name }
    const wanted = partOf(name).text
    const there = disk.list(parent).unsorted.find((folder) => folder.name.lower === wanted)
    if (there) return { state: "exists", folder: parent, name: there.name.shown }
    const path = join(parent, name)
    if (!disk.closed(parent) && isTaken(path)) return { state: "exists", folder: parent, name }
    return { state: "new", folder: parent, name, likely, row: rowFor(path) }
  }

  /** What the text finds from here, and elsewhere without those. */
  function both(asked: Asked, isPath: boolean): Both {
    const { folder } = asked
    const here = isPath ? levelByLevel(asked).filter(({ path }) => path !== folder) : named(asked)
    const own = new Set([folder, ...here.map(({ path }) => path)].map(written.path))
    return { here, away: elsewhere(asked).filter(({ path }) => !own.has(path)) }
  }

  const finish = ({ path, shown, marks }: Candidate, similar: boolean, from?: string): Found => ({
    path, shown, ...(from !== undefined && { from }), ...(similar && { similar }),
    // Worked out when a row is drawn: there can be thousands that aren't.
    matched: () => new Set(marks.flatMap(({ offset, matched }) => matched().map((at) => offset + at)).filter((at) => at >= 0)),
  })

  return {
    search({ folder: at, text: typed, hidden = false }: Spot & { hidden?: boolean }): Search {
      const spot: Spot = { folder: tidy(at), text: typed.trim() }
      const { folder, text } = spot
      const asked: Asked = { ...spot, hidden }
      disk.open(folder)
      if (text === "") {
        const folders = disk.list(folder).folders.filter((child) => isListed(child, text, hidden))
          .map(({ path, name }): Found => ({ path, shown: name.shown, matched: () => new Set(), from: folder }))
        return { spot, folders, total: folders.length }
      }

      const isPath = text.includes("/") || text === "~" || text === ".."
      const from = startOf(text, folder)
      const strict = both({ ...asked, strict: true }, isPath)
      const isStrict = strict.here.length + strict.away.length > 0
      const loose = () => both(asked, isPath)
      const found = isStrict ? strict : loose()
      const { here, away } = found
      const bestHere = here.reduce((best, { close }) => Math.min(best, close), NONE)
      const bestAway = away[0]?.close ?? NONE
      // What's typed is likelier here, unless it's only inside a name here and fits better elsewhere.
      const awayFirst = bestHere >= MIDDLE && bestAway < bestHere
      // A name that only similar folders are there for is probably a new one's. A short path rather stands for a folder that's
      // there; if it stands for none, its end is a new name, unless a folder farther down starts with it: `fe/theme`.
      const likely = !isStrict && (isPath ? here.length === 0 && bestAway >= WORD : bestHere >= LETTERS && bestAway >= LETTERS)
      const creation = creationOf(text, parentFor(asked, found, isStrict ? loose : () => found), likely)
      const total = here.length + away.length
      // Strict ones may still come, and the list mustn't change from one kind to the other before the user's eyes.
      if (!isStrict && total > 0 && known.growing) {
        return { spot, folders: [], total: 0, held: true, ...(creation !== undefined && { creation }) }
      }
      const similar = !isStrict && !known.growing
      const nearby = here.map((at) => finish(at, similar, from))
      const distant = away.slice(0, awayFirst && here.length > 0 ? MOST_ELSEWHERE_FIRST : MOST_ELSEWHERE).map((at) => finish(at, similar))
      return {
        spot, folders: awayFirst ? [...distant, ...nearby] : [...nearby, ...distant], total,
        ...(similar && { similar }), ...(creation !== undefined && { creation }),
      }
    },

    follow({ folder: at, text }: Spot): Spot {
      const folder = tidy(at)
      const cut = text.lastIndexOf("/")
      const [head, rest] = [text.slice(0, cut), text.slice(cut + 1)]
      if (cut < 0) return { folder, text }
      if (/^~?\//.test(text)) {
        const to = text.startsWith("~") ? join(home, head.slice(1)) : join("/", head)
        return isDirectory(to) ? { folder: to, text: rest } : { folder, text }
      }
      if (rest !== "") return { folder, text }
      if (head === "..") return { folder: dirname(folder), text: "" }
      // Only a whole name: `v/` is the start of `v/fe`.
      const { text: name } = partOf(head)
      disk.open(folder)
      const { folders } = disk.list(folder)
      const named = folders.find(({ path }) => basename(path) === head) ?? folders.find((child) => child.name.lower === name)
      return named ? { folder: named.path, text: "" } : { folder, text }
    },
  }
}

/** `typed` is all that's typed, or if it's `inPath`, a part of that. `slash`: there's one before it. */
function wantedName(typed: string, { strict, slash, inPath }: { strict: boolean; slash: boolean; inPath: boolean }): Wanted {
  const part = partOf(typed)
  const { text } = part
  const marked = strict && slash ? [-1] : []
  if (text === "") return { text, fit: () => ({ close: WHOLE, points: POINTS[WHOLE], matched: () => marked }) }
  if (!strict) {
    return { text, fit(name) {
      const fits = fit(name, part)
      return fits && { ...fits, points: POINTS[fits.close], matched: () => matchedIn(name, part, fits) }
    } }
  }
  const wanted = strictly(slash ? `/${typed}` : typed, inPath)
  return { text, fit({ shown }) {
    const folder = searchedFolder(shown)
    const fits = wanted.fit(folder)
    return fits && { ...fits, matched: () => [...marked, ...wanted.matched(folder)] }
  } }
}

/** For createDirectory, with the parent as it is now. If that isn't a directory, createDirectory explains it. */
function rowFor(literal: string): NewDirectory {
  try {
    const { path, dev, ino } = createDestination(literal)
    return { path, parent: { dev, ino }, literal }
  } catch {
    return { path: literal, literal }
  }
}

/**
 * What Tab writes out: `ai-/gg/oo` becomes the folder ai-foo/gogo/ohoh, where typing goes on. It's the folder that's
 * meant, or the one a new folder would be made in, with its name. `chosen` is what the user moved the highlight to; without
 * it, the highlight is still where the search put it. Undefined if there's nothing to write out.
 */
export function expand({ spot, folders, creation, held }: Search, chosen?: Found | Creation): Spot | undefined {
  if (spot.text === "") return undefined
  const likely = creation?.state === "new" && creation.likely
  if (held && !chosen) return undefined // what's meant isn't known yet
  const meant = chosen ?? (likely ? folders.find(({ from }) => from !== undefined) : folders[0])
  if (meant && "path" in meant) return { folder: meant.path, text: "" }
  if (!spot.text.includes("/") || !creation || creation.state === "nowhere") return undefined
  return { folder: creation.folder, text: creation.name }
}

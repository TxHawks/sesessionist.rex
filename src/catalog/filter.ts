// The filter of every list: everything that's typed has to be there literally and in order. The folder screen's search has the
// same rules and one more (src/folders/strict.ts), and only if they find nothing, looser ones (src/folders/fuzzy.ts).
import { endsInWord, withoutAccents, withoutCase } from "./text.ts"

export interface FilterMatch {
  /** The whole name was typed. */
  whole: boolean
  /** Every part that was typed can be found at a word's start. */
  atWords: boolean
  /**
   * Which characters matched, as string offsets in the name and in the path, with the slashes and dots that were typed. Of
   * several ways to match, it's the one with the most in the name, then with the most parts at a word's start, then the first.
   */
  inName: Set<number>
  inPath: Set<number>
}

/**
 * Whether the filter `query` finds a row, by its name and, if that's known, its full path. What's searched is the path with
 * the name as one more folder at its end.
 *
 * Spaces (U+0020 only), slashes and dots divide the filter into parts. After a space, the next part is anywhere later. After a
 * slash, it's at the start of a later folder's name; a slash at the start allows the first folder, too. After a dot, it's right
 * after a later dot in the same folder's name. The first part is anywhere.
 *
 * Without a slash in the filter, its end has to be in the row's name or in its folder's own name. If those are the same, they
 * count as one for a space: `web log` doesn't find `login-web` in a folder `login-web`.
 *
 * An icon that the name starts with isn't searched. Without `icon`, it's part of the name, as in a branch's.
 */
export function matchFilter(query: string, name: string, path?: string, { icon = true } = {}): FilterMatch | undefined {
  const parts = partsOf(query)
  const bare = icon ? withoutIcon(name) : name
  const searched = searchedText(bare, path)
  const way = findWay(parts, searched, toMark(searched))
  if (way === undefined) return undefined

  const atWords = findWay(parts, searched, ({ starts }) => starts ? 0 : undefined) !== undefined
  const match: FilterMatch = { whole: isWhole(parts, bare), atWords, inName: new Set(), inPath: new Set() }
  for (const at of lettersIn(way)) {
    const offset = searched.offsetOf(at)
    if (at >= searched.name) match.inName.add(offset + name.length - bare.length)
    else if (offset < path!.length) match.inPath.add(offset) // not the slash between the path and the name
  }
  return match
}

// Unicode has some arrows among the symbols that are icons (So), and others not.
const ARROW = "[\\u2190-\\u21ff\\u2303\\u2304\\u2794\\u2798-\\u27af\\u27b1-\\u27be\\u2b00-\\u2b11\\u2b30-\\u2b4f\\u2b5a-\\u2bb9\\u2bec-\\u2bef\\u{1f800}-\\u{1f8ff}]"
const SYMBOL = "[\\p{Co}\\p{So}\\p{Cf}\\ufe0e\\ufe0f\\u{1f3fb}-\\u{1f3ff}]"
/** An emoji can start with any character, such as 1 or ↗, and has U+FE0F or U+20E3 after it then. */
const EMOJI = ".[\\ufe0f\\u20e3]\\u20e3?"
const ICON_AT_START = new RegExp(`^ *(?:(?:(?!${ARROW})${SYMBOL}|${EMOJI})\\s*)*`, "u")

/**
 * A name without the icon that it starts with, and the space after that, as nobody types them. There can be nothing left. An
 * arrow that isn't an emoji is text, as are − and ±.
 */
const withoutIcon = (name: string): string => name.replace(ICON_AT_START, "")

// ---- Letters --------------------------------------------------------------------

/** A text letter by letter, as it's compared: each character, and with a Latin letter the accents that follow it. */
interface Letters {
  exact: string[]
  /** Without accents. */
  plain: string[]
  /** Where each starts in the text. Without it, that's its index. */
  offsets?: number[]
}

const ASCII = /^[\x00-\x7f]*$/

function lettersOf(text: string): Letters {
  if (ASCII.test(text)) {
    // Most text is, and this is many times faster: the folder screen searches thousands of paths.
    const exact = text.toLowerCase().split("")
    return { exact, plain: exact }
  }
  const exact: string[] = []
  const plain: string[] = []
  const offsets: number[] = []
  let offset = 0
  for (const [letter] of text.matchAll(/\p{Script=Latin}\p{M}*|./gsu)) {
    const same = withoutCase(letter.normalize("NFC"))
    exact.push(same)
    // Some accents are still characters of their own.
    plain.push(withoutAccents(same).replace(/^([a-z])\p{M}+/u, "$1"))
    offsets.push(offset)
    offset += letter.length
  }
  return { exact, plain, offsets }
}

/** What's searched of a row. */
export interface Searched {
  exact: string[]
  plain: string[]
  /** Where a letter starts in the path, or from `name` on in the name. */
  offsetOf: (at: number) => number
  /** Where the folder's own name starts, and where the row's does. Without a path, both are 0. */
  folder: number
  name: number
  /** Both are the same. */
  repeated: boolean
  /** The row is a folder: see `searchedFolder`. */
  isFolder: boolean
}

function searchedText(name: string, path: string | undefined): Searched {
  const last = lettersOf(name)
  const offsetOf = (at: number) => last.offsets?.[at] ?? at
  if (path === undefined) return { exact: last.exact, plain: last.plain, offsetOf, folder: 0, name: 0, repeated: false, isFolder: false }
  const { exact, plain, offsets } = lettersOf(path.replace(/\/*$/, "/"))
  const folder = lastName(exact)
  const own = exact.length - 1 - folder
  return {
    exact: [...exact, ...last.exact], plain: [...plain, ...last.plain],
    offsetOf: (at) => at < exact.length ? offsets?.[at] ?? at : offsetOf(at - exact.length),
    folder, name: exact.length, isFolder: false,
    repeated: last.exact.length === own && last.exact.every((letter, nth) => exact[folder + nth] === letter),
  }
}

/**
 * What's searched of a row that's a folder itself: its path, whose last name is the row's. Every filter has to end in that one,
 * also with a slash, because a folder that's found would bring all those below it. With a slash at its end, a filter finds a
 * folder and what's directly in it.
 */
export function searchedFolder(path: string): Searched {
  const { exact, plain, offsets } = lettersOf(`${path}/`)
  const name = lastName(exact)
  return { exact, plain, offsetOf: (at) => offsets?.[at] ?? at, folder: name, name, repeated: false, isFolder: true }
}

/** Where the last name starts in a path that ends in a slash. */
function lastName(path: string[]): number {
  let at = path.length - 1
  while (at > 0 && path[at - 1] !== "/") at--
  return at
}

// ---- The filter's parts -----------------------------------------------------------

/**
 * What's typed between two dividers, which can be nothing. `after` is the divider before it, or "" at the start. An accent counts
 * only in a part that's typed with one, and a capital never.
 */
interface Part { after: string; letters: string[]; accented: boolean }

/** Spaces at the ends and repeated ones mean nothing. A dot right after a slash is the start of the folder's name. */
export function partsOf(query: string): Part[] {
  const parts: Part[] = []
  for (const [, slash, folder, after, text] of spaced(query).matchAll(/(\/)(\.?[^ /.]*)|([. ]|^)([^ /.]*)/g)) {
    const { exact, plain } = lettersOf(folder ?? text!)
    const accented = exact.some((letter, at) => letter !== plain[at])
    parts.push({ after: slash ?? after!, letters: accented ? exact : plain, accented })
  }
  return parts
}

/** Other spaces than U+0020 can be in a name, also in a branch's. */
export const trimSpaces = (text: string): string => text.replace(/^ +| +$/g, "")

const spaced = (text: string): string => trimSpaces(text).replace(/ +/g, " ")

/** Where a part's letters are next in `text`, from `from` on, or -1. */
function nextPlace(letters: string[], text: string[], from: number): number {
  for (let at = from; at + letters.length <= text.length; at++) {
    let same = 0
    while (same < letters.length && text[at + same] === letters[same]) same++
    if (same === letters.length) return at
  }
  return -1
}

/** Whether the parts and what's between them are all of the name. */
function isWhole(parts: Part[], name: string): boolean {
  const { exact, plain } = lettersOf(spaced(name))
  let at = 0
  for (const part of parts) {
    if (part.after !== "" && exact[at++] !== part.after) return false
    if (nextPlace(part.letters, part.accented ? exact : plain, at) !== at) return false
    at += part.letters.length
  }
  return at === exact.length
}

// ---- Ways to match ----------------------------------------------------------------

/** Where a part is, and the best way to go on from there. */
export interface Way {
  /** Which part it is. */
  nth: number
  part: Part
  /** From its first letter up to `end`. */
  at: number
  end: number
  /** The same with the slash or dot that's typed before it. */
  from: number
  /** It's not in the middle of a word. */
  starts: boolean
  /** Up to where the name is as it's typed: with the next parts, too, if the dot or the space between them is there as well. */
  run: number
  next: Way | undefined
  /** With all that follow. */
  worth: number
}

/** What it's worth that a part is at a place, or undefined if it mustn't be there. */
type Worth = (way: Omit<Way, "worth">) => number | undefined

/** The way to mark: the one with the most letters in the row's name, then with the most parts that aren't in the middle of a word. */
export const toMark = ({ name }: Searched): Worth => ({ part, at, starts }) => {
  // A slash doesn't count: the one before the name isn't in it.
  const inName = at < name ? 0 : part.letters.length + (part.after === "." ? 1 : 0)
  return inName * 1_000_000 + (starts ? 1 : 0)
}

/** Which letters a way has, with the slashes and dots that were typed. */
export function lettersIn(way: Way): number[] {
  const letters: number[] = []
  for (let part: Way | undefined = way; part !== undefined; part = part.next) {
    for (let at = part.from; at < part.end; at++) letters.push(at)
  }
  return letters
}

/** Of the ways to match all parts, the one that's worth most. Of equal ones, it's the first. */
export function findWay(parts: readonly Part[], searched: Searched, worthOf: Worth): Way | undefined {
  const { exact, plain, folder, name, repeated, isFolder } = searched
  const lastFrom = !isFolder && parts.some(({ after }) => after === "/") ? 0 : folder
  let ways: Way[] = [] // from the last part to the first, the best one for each place where the part can be
  for (let nth = parts.length - 1; nth >= 0; nth--) {
    const part = parts[nth]!
    const { after, letters } = part
    const text = part.accented ? exact : plain
    const divided = after === "/" || after === "."
    const following = parts[nth + 1]?.after
    /** The next part is only the slash that ends a folder's filter. */
    const isLast = isFolder && following === "/" && nth === parts.length - 2 && parts[nth + 1]!.letters.length === 0
    const longer: Way[] = []
    const first = following === undefined ? lastFrom : 0
    for (let at = nextPlace(letters, text, first); at >= 0; at = nextPlace(letters, text, at + 1)) {
      if (divided && exact[at - 1] !== after && !(after === "/" && nth === 0 && at === 0)) continue
      const end = at + letters.length
      // The next part is before this, if there's a limit: a dot is in the same folder's name, and a last slash right after it.
      let until = Infinity
      if (following === "." || isLast) {
        const slash = exact.indexOf("/", end)
        if (slash >= 0) until = isLast ? slash + 1 : slash
      }
      // With this one, nothing is lost: what's in the name is in its folder's, too.
      if (following === " " && repeated && at >= folder && at < name) until = name
      const next = following === undefined ? undefined : bestOf(ways, end, until)
      if (following !== undefined && next === undefined) continue
      const goesOn = following === "." ? next?.from === end : following === " " && exact[end] === " " && next?.from === end + 1
      const way = {
        nth, part, at, end, from: divided && at > 0 ? at - 1 : at, next, run: goesOn ? next!.run : end,
        starts: letters.length === 0 || at === 0 || !endsInWord(plain[at - 1]!),
      }
      const worth = worthOf(way)
      if (worth !== undefined) longer.push({ ...way, worth: worth + (next?.worth ?? 0) })
    }
    if (longer.length === 0) return undefined
    ways = longer
  }
  return bestOf(ways)
}

/** Of the ways from `from` on and before `until`, the one that's worth most, or the first of those. */
function bestOf(ways: Way[], from = 0, until = Infinity): Way | undefined {
  let best: Way | undefined
  for (const way of ways) {
    if (way.from >= from && way.from < until && (best === undefined || way.worth > best.worth)) best = way
  }
  return best
}

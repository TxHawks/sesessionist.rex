// The filter of every list: everything that's typed has to be there literally and in order. Only the folder screen has another
// search (src/folders/fuzzy.ts).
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
  let way = findWay(parts, searched)
  if (way === undefined) return undefined

  const atWords = findWay(parts, searched, { atWords: true }) !== undefined
  const match: FilterMatch = { whole: isWhole(parts, bare), atWords, inName: new Set(), inPath: new Set() }
  for (; way !== undefined; way = way.next) {
    for (let at = way.from; at < way.end; at++) {
      const { offset } = searched.text[at]!
      if (at >= searched.name) match.inName.add(offset + name.length - bare.length)
      else if (offset < path!.length) match.inPath.add(offset) // not the slash between the path and the name
    }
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

/** A character, and with a Latin letter the accents that follow it, as it's compared. */
interface Letter { offset: number; exact: string; plain: string }

function lettersOf(text: string): Letter[] {
  const letters: Letter[] = []
  let offset = 0
  for (const [letter] of text.matchAll(/\p{Script=Latin}\p{M}*|./gsu)) {
    const exact = withoutCase(letter.normalize("NFC"))
    // Some accents are still characters of their own.
    letters.push({ offset, exact, plain: withoutAccents(exact).replace(/^([a-z])\p{M}+/u, "$1") })
    offset += letter.length
  }
  return letters
}

interface Searched {
  text: Letter[]
  /** Where the folder's own name starts, and where the row's does. Without a path, both are 0. */
  folder: number
  name: number
  /** Both are the same. */
  repeated: boolean
}

function searchedText(name: string, path: string | undefined): Searched {
  const last = lettersOf(name)
  if (path === undefined) return { text: last, folder: 0, name: 0, repeated: false }
  const text = lettersOf(path.replace(/\/*$/, "/"))
  let folder = text.length - 1
  while (folder > 0 && text[folder - 1]!.exact !== "/") folder--
  const repeated = last.length === text.length - 1 - folder && last.every(({ exact }, nth) => text[folder + nth]!.exact === exact)
  return { text: [...text, ...last], folder, name: text.length, repeated }
}

// ---- The filter's parts -----------------------------------------------------------

/** What's typed between two dividers, which can be nothing. `after` is the divider before it, or "" at the start. */
interface Part { after: string; letters: Letter[]; accented: boolean }

/** Spaces at the ends and repeated ones mean nothing. A dot right after a slash is the start of the folder's name. */
function partsOf(query: string): Part[] {
  const parts: Part[] = []
  for (const [, slash, folder, after, text] of spaced(query).matchAll(/(\/)(\.?[^ /.]*)|([. ]|^)([^ /.]*)/g)) {
    const letters = lettersOf(folder ?? text!)
    parts.push({ after: slash ?? after!, letters, accented: letters.some(({ exact, plain }) => exact !== plain) })
  }
  return parts
}

/** Other spaces than U+0020 can be in a name, also in a branch's. */
export const trimSpaces = (text: string): string => text.replace(/^ +| +$/g, "")

const spaced = (text: string): string => trimSpaces(text).replace(/ +/g, " ")

/** An accent counts only in a part that's typed with one, and a capital never. */
const fits = ({ letters, accented }: Part, text: Letter[], at: number): boolean =>
  letters.every(({ exact, plain }, nth) => accented ? text[at + nth]?.exact === exact : text[at + nth]?.plain === plain)

/** Whether the parts and what's between them are all of the name. */
function isWhole(parts: Part[], name: string): boolean {
  const letters = lettersOf(spaced(name))
  let at = 0
  for (const part of parts) {
    if (part.after !== "" && letters[at++]?.exact !== part.after) return false
    if (!fits(part, letters, at)) return false
    at += part.letters.length
  }
  return at === letters.length
}

// ---- Ways to match ----------------------------------------------------------------

/** Where a part is, and the best way to go on from there. */
interface Way {
  /** From its first character up to `end`, with the slash or dot that's typed before it. */
  from: number
  end: number
  next: Way | undefined
  /** How many characters are in the row's name, and how many parts aren't in the middle of a word, from this part on. */
  inName: number
  starts: number
}

/** The best way to match all parts, or with `atWords`, the best of those where none of them is in the middle of a word. */
function findWay(parts: Part[], { text, folder, name, repeated }: Searched, { atWords = false } = {}): Way | undefined {
  const lastFrom = parts.some(({ after }) => after === "/") ? 0 : folder
  let ways: Way[] = [] // from the last part to the first, the best one for each place where the part can be
  for (let nth = parts.length - 1; nth >= 0; nth--) {
    const part = parts[nth]!
    const { after, letters } = part
    const divided = after === "/" || after === "."
    const following = parts[nth + 1]?.after
    const longer: Way[] = []
    for (let at = following === undefined ? lastFrom : 0; at + letters.length <= text.length; at++) {
      if (!fits(part, text, at)) continue
      if (divided && text[at - 1]?.exact !== after && !(after === "/" && nth === 0 && at === 0)) continue
      const starts = letters.length === 0 || at === 0 || !endsInWord(text[at - 1]!.plain)
      if (atWords && !starts) continue
      const end = at + letters.length
      // The next part is before this, if there's a limit: a dot is in the same folder's name.
      let until = following === "." ? text.findIndex(({ exact }, index) => index >= end && exact === "/") : -1
      // With this one, nothing is lost: what's in the name is in its folder's, too.
      if (following === " " && repeated && at >= folder && at < name) until = name
      const next = bestOf(ways, end, until < 0 ? Infinity : until)
      if (following !== undefined && next === undefined) continue
      longer.push({
        from: divided && at > 0 ? at - 1 : at, end, next,
        // A slash doesn't count: the one before the name isn't in it.
        inName: (at < name ? 0 : letters.length + (after === "." ? 1 : 0)) + (next?.inName ?? 0),
        starts: (starts ? 1 : 0) + (next?.starts ?? 0),
      })
    }
    ways = longer
  }
  return bestOf(ways)
}

/** Of the ways from `from` on and before `until`, the one with the most in the row's name, then at word starts, then the first. */
function bestOf(ways: Way[], from = 0, until = Infinity): Way | undefined {
  let best: Way | undefined
  for (const way of ways) {
    if (way.from < from || way.from >= until) continue
    if (best === undefined || way.inName > best.inName || way.inName === best.inName && way.starts > best.starts) best = way
  }
  return best
}

// The strict filter of home and Edit MRU: everything that's typed has to be there literally and in order. The folder screen's
// search is another one (src/folders/fuzzy.ts).
import { endsInWord, lowerCase, withoutAccents } from "./text.ts"

export interface FilterMatch {
  /** The whole name was typed. */
  whole: boolean
  /** Every part that was typed can be found at a word's start. */
  atWords: boolean
  /** Which characters matched, as string offsets in the name and in the path. */
  inName: Set<number>
  inPath: Set<number>
}

/**
 * Whether the filter `query` finds a row, by its name and, if that's known, its full path. What's searched is the path with
 * the name as one more folder at its end.
 *
 * Spaces, slashes and dots divide the filter into parts. After a space, the next part is anywhere later. After a slash, it's
 * at the start of a later folder's name; a slash at the start allows the first folder, too. After a dot, it's right after a
 * later dot in the same folder's name. The first part is anywhere.
 *
 * Without a slash in the filter, its end has to be in the row's name or in its folder's own name. If those are the same, they
 * count as one for a space: `web log` doesn't find `login-web` in a folder `login-web`.
 */
export function matchFilter(query: string, name: string, path?: string): FilterMatch | undefined {
  const parts = partsOf(query)
  const bare = withoutIcon(name)
  const searched = searchedText(bare, path)
  const atWords = findWay(parts, searched, { atWords: true })
  let way = atWords ?? findWay(parts, searched, { atWords: false })
  if (way === undefined) return undefined

  const match: FilterMatch = { whole: isWhole(parts, bare), atWords: atWords !== undefined, inName: new Set(), inPath: new Set() }
  for (; way !== undefined; way = way.before) {
    for (let at = way.at; at < way.end; at++) {
      const { offset } = searched.text[at]!
      if (at < searched.name) match.inPath.add(offset)
      else match.inName.add(offset + name.length - bare.length)
    }
  }
  return match
}

/** A name without the icon that it starts with, as nobody types that. */
const withoutIcon = (name: string): string =>
  name.replace(/^[\s\p{Co}\p{So}\p{Cf}\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}]+/u, "") || name

// ---- Letters --------------------------------------------------------------------

/** A character, and with a Latin letter the accents that follow it, as it's compared. */
interface Letter { offset: number; exact: string; plain: string }

function lettersOf(text: string): Letter[] {
  const letters: Letter[] = []
  let offset = 0
  for (const [letter] of text.matchAll(/\p{Script=Latin}\p{M}*|./gsu)) {
    const exact = lowerCase(letter.normalize("NFC"))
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

const spaced = (text: string): string => text.trim().replace(/ +/g, " ")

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

/** Where a part is, with a way to match those before it. */
interface Way { at: number; end: number; before: Way | undefined }

/** A way to match all parts, or with `atWords`, one where each of them starts a word. */
function findWay(parts: Part[], { text, folder, name, repeated }: Searched, { atWords }: { atWords: boolean }): Way | undefined {
  const from = parts.some(({ after }) => after === "/") ? 0 : folder // for the last part
  let ways: Way[] = [] // one for each place where the last of the parts so far can be
  parts.forEach((part, nth) => {
    const { after, letters } = part
    const longer: Way[] = []
    let passed = 0
    for (let at = nth === parts.length - 1 ? from : 0; at + letters.length <= text.length; at++) {
      if (!fits(part, text, at)) continue
      if (atWords && letters.length > 0 && at > 0 && endsInWord(text[at - 1]!.plain)) continue
      const divided = after === "/" || after === "."
      if (divided && text[at - 1]?.exact !== after && !(after === "/" && nth === 0 && at === 0)) continue
      // The latest place for the part before is as good as any: what can follow an earlier one can follow this, too.
      for (; passed < ways.length && ways[passed]!.end <= (divided ? at - 1 : at); passed++);
      const before = ways[passed - 1]
      if (nth > 0 && before === undefined) continue
      if (before !== undefined && after === "." && text.slice(before.end, at).some(({ exact }) => exact === "/")) continue
      // Nothing is lost by this: what's in the name is in its folder's, too.
      if (before !== undefined && after === " " && repeated && at >= name && before.at >= folder && before.at < name) continue
      longer.push({ at, end: at + letters.length, before })
    }
    ways = longer
  })
  return ways.at(-1)
}

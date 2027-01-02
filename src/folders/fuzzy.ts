// The fuzzy matcher of the folder screen's search, like fzf's: it finds a word's letters in order, with others between them.
// It's only for when nothing fits by the rules that this search shares with every list's filter: see src/folders/strict.ts.
// fzf's extended-search operators (' ^ $ ! |) are ordinary characters here.
import { endsInWord, lowerCase, withoutAccents } from "../catalog/text.ts"

interface Term { chars: string[]; ignoreAccents: boolean }

function parseTerms(query: string): Term[] {
  return query.split(" ").filter((term) => term !== "").map(parseTerm)
}

/** Capitals never count, and accents only in a term that has one. */
function parseTerm(term: string): Term {
  const lower = lowerCase(term)
  return { chars: Array.from(lower), ignoreAccents: withoutAccents(lower) === lower }
}

/** `text` as the term is compared with it. */
function comparable(term: Term, text: string): string {
  const lower = lowerCase(text)
  return term.ignoreAccents ? withoutAccents(lower) : lower
}

/** Whether the term's characters occur in `text` in order. */
function matches(term: Term, text: string): boolean {
  let next = 0
  for (const char of comparable(term, text)) {
    if (char === term.chars[next]) next++
    if (next === term.chars.length) return true
  }
  return false
}

/** Which characters of `text` the query matched, as string offsets; undefined if it doesn't have all terms. */
export function matchPositions(text: string, query: string): Set<number> | undefined {
  const positions = new Set<number>()
  for (const term of parseTerms(query)) {
    if (!matches(term, text)) return undefined
    for (const offset of bestMatch(term, text)) positions.add(offset)
  }
  return positions
}

/** A way to match a term's first characters: where the last of them is, and `before` it the others. */
interface Match { at: number; score: number; run: number; before?: Match }

// fzf's scores. A gap costs GAP and 1 for each character in it.
const CHAR = 16
const GAP = 2
const WORD_START = 8
const ADJACENT = 4

/** The offsets of a term's best match in `text`, at word starts if it can be, with few and short gaps. */
function bestMatch(term: Term, text: string): number[] {
  const chars: { char: string; offset: number; bonus: number }[] = []
  let offset = 0
  let previous = " "
  for (const original of text) {
    const bonus = startBonus(previous, original)
    for (const char of comparable(term, original)) chars.push({ char, offset, bonus })
    offset += original.length
    previous = original
  }

  let matches: Match[] = [] // of the characters so far, by where the last one is
  term.chars.forEach((wanted, nth) => {
    const longer: Match[] = []
    let passed = 0
    let distant: Match | undefined // the best of the passed ones, which leave a gap
    chars.forEach(({ char, bonus }, at) => {
      if (char !== wanted) return
      if (nth === 0) return void longer.push({ at, score: CHAR + 2 * bonus, run: bonus })
      for (; passed < matches.length && matches[passed]!.at < at - 1; passed++) {
        const match = matches[passed]!
        if (distant === undefined || match.score + match.at > distant.score + distant.at) distant = match
      }
      const next = matches[passed]
      const adjacent = next?.at === at - 1 ? next : undefined
      const far = distant && Math.max(0, distant.score - GAP - (at - distant.at - 1)) + CHAR + bonus
      const near = adjacent && adjacent.score + CHAR + Math.max(bonus, adjacent.run, ADJACENT)
      if (near !== undefined && near >= (far ?? 0)) {
        // A run counts as much as the word start it includes.
        longer.push({ at, score: near, run: bonus >= WORD_START ? Math.max(bonus, adjacent!.run) : adjacent!.run, before: adjacent! })
      } else if (far !== undefined) {
        longer.push({ at, score: far, run: bonus, before: distant! })
      }
    })
    matches = longer
  })

  const offsets: number[] = []
  let match = matches.reduce<Match | undefined>((best, other) => best && best.score >= other.score ? best : other, undefined)
  for (; match !== undefined; match = match.before) offsets.push(chars[match.at]!.offset)
  return offsets
}

/** What matching `char` is worth for its place in a word. */
function startBonus(previous: string, char: string): number {
  if (!endsInWord(char)) return WORD_START
  if (/\s/.test(previous)) return WORD_START + 2
  if ("/,:;|".includes(previous)) return WORD_START + 1
  if (!endsInWord(previous)) return WORD_START
  const hump = /\p{Ll}/u.test(previous) && /\p{Lu}/u.test(char) || !/\p{N}/u.test(previous) && /\p{N}/u.test(char)
  return hump ? WORD_START - 1 : 0
}

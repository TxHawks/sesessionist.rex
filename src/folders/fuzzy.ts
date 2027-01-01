// The fuzzy matcher of the folder screen's search, like fzf's: it finds a word's letters in order, with others between them.
// fzf's extended-search operators (' ^ $ ! |) are ordinary characters here.
import { endsInWord, lowerCase, withoutAccents } from "../catalog/text.ts"

export interface Term { chars: string[]; caseSensitive: boolean; ignoreAccents: boolean }

export function parseTerms(query: string): Term[] {
  return query.split(" ").filter((term) => term !== "").map(parseTerm)
}

/** Smart case and accents, per term: a capital or an accent in the query makes it count. */
function parseTerm(term: string): Term {
  const lower = lowerCase(term)
  const caseSensitive = lower !== term
  return { chars: Array.from(term), caseSensitive, ignoreAccents: withoutAccents(lower) === lower }
}

/** `text` as the term is compared with it. */
function comparable(term: Term, text: string): string {
  const candidate = term.caseSensitive ? text : lowerCase(text)
  return term.ignoreAccents ? withoutAccents(candidate) : candidate
}

/** Whether the term's characters occur in `text` in order. */
export function matches(term: Term, text: string): boolean {
  let next = 0
  for (const char of comparable(term, text)) {
    if (char === term.chars[next]) next++
    if (next === term.chars.length) return true
  }
  return false
}

/**
 * Which characters the query matched, as string offsets in each of a row's searched `fields`; undefined if
 * a term matches none of them. A term counts only in the first field it matches.
 */
export function matchPositions(fields: readonly string[], query: string): Set<number>[] | undefined {
  const positions = fields.map(() => new Set<number>())
  for (const term of parseTerms(query)) {
    const at = fields.findIndex((field) => matches(term, field))
    if (at < 0) return undefined
    for (const offset of bestMatch(term, fields[at]!)) positions[at]!.add(offset)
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

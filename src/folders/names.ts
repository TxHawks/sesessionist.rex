// How folder names are shown, and how typed text is compared with them.
import { lowerCase, withoutAccents } from "../catalog/text.ts"
import { matchPositions } from "./fuzzy.ts"

/**
 * A folder's name, safe to draw, and as typed text is compared with it. The three have the same length, so an offset in one
 * is an offset in the others.
 */
export interface Name { shown: string; lower: string; plain: string }

/** What `displayPath` escapes. Here each becomes one character, so that offsets stay right. */
const UNPRINTABLE = /(?! )[\p{C}\p{Z}]/gu
const ASCII = /^[ -~]*$/

/**
 * Text from the file system made safe to draw. The Finder decomposes accents (é is e and ´), so they're put together again.
 */
export function safe(text: string): string {
  if (ASCII.test(text)) return text
  return printable(text.normalize("NFC"))
}

/** Text that's being typed, made safe to draw. An offset in it stays the same. */
export const printable = (text: string): string => text.replace(UNPRINTABLE, (char) => "\ufffd".repeat(char.length))

export const nameOf = (text: string): Name => folded(safe(text))

function folded(shown: string): Name {
  if (ASCII.test(shown)) {
    const lower = shown.toLowerCase()
    return { shown, lower, plain: lower }
  }
  let [lower, plain] = ["", ""]
  for (const char of shown) {
    let same = FOLDED.get(char)
    if (!same) {
      const low = fitted(lowerCase(char), char.length)
      same = { lower: low, plain: fitted(withoutAccents(low), char.length) }
      FOLDED.set(char, same)
    }
    lower += same.lower
    plain += same.plain
  }
  return { shown, lower, plain }
}

/** The order of ASCII characters, as Intl.Collator has it. */
const ORDER = " _-,;:!?.'\"()[]{}@*/\\&#%`^+<=>|~$0123456789abcdefghijklmnopqrstuvwxyz"
const RANKS = Array.from({ length: 128 }, (_, code) => ORDER.indexOf(String.fromCharCode(code)))
const rankOf = (unit: number): number => unit < RANKS.length ? RANKS[unit]! : unit
const isDigit = (unit: number): boolean => unit >= 48 && unit <= 57

/**
 * For sorting folders and files by their `plain` names: like the Finder, with 2 before 10. For ASCII, it's what
 * `new Intl.Collator("en", { sensitivity: "base", numeric: true })` does, which the native build doesn't have.
 */
export function compareNames(a: string, b: string): number {
  let [i, j] = [0, 0]
  while (i < a.length && j < b.length) {
    if (isDigit(a.charCodeAt(i)) && isDigit(b.charCodeAt(j))) {
      const [endA, endB] = [endOfDigits(a, i), endOfDigits(b, j)]
      const [x, y] = [a.slice(i, endA).replace(/^0+/, ""), b.slice(j, endB).replace(/^0+/, "")]
      if (x !== y) return x.length - y.length || (x < y ? -1 : 1)
      i = endA
      j = endB
      continue
    }
    const by = rankOf(a.charCodeAt(i++)) - rankOf(b.charCodeAt(j++))
    if (by !== 0) return by
  }
  return (a.length - i) - (b.length - j)
}

function endOfDigits(text: string, from: number): number {
  let end = from
  while (end < text.length && isDigit(text.charCodeAt(end))) end++
  return end
}

/** Characters seen before: working one out takes longer than all the rest. */
const FOLDED = new Map<string, { lower: string; plain: string }>()

/** A few letters, such as İ, change their length with their case. */
const fitted = (text: string, length: number): string => text.slice(0, length).padEnd(length)

/** A typed name, or a part of a typed path. Case never counts, and an accent only if it's typed. */
export interface Part { text: string; in: "lower" | "plain"; words: string[] }

export function partOf(typed: string): Part {
  const { lower, plain } = folded(typed.normalize("NFC").trim())
  return { text: lower, in: lower === plain ? "plain" : "lower", words: lower.split(" ").filter(Boolean) }
}

/** How well a part fits a name, best first. LETTERS are in order, starting with the name's first; LOOSE ones start later. */
export type Closeness = 0 | 1 | 2 | 3 | 4 | 5
export const WHOLE = 0
export const START = 1
export const WORD = 2
export const MIDDLE = 3
export const LETTERS = 4
export const LOOSE = 5
/** What each is worth in the order of the folders found. */
export const POINTS = [60, 40, 26, 12, 4, 0] as const

export interface Fit {
  close: Closeness
  /** Where the part is in the name as it was typed. */
  at?: number
  /** Only a bit from the middle of a word fits. It's enough to find a folder, but not to create one in it. */
  vague?: true
}

/** An empty part is the whole of any name. */
export const fit = (name: Name, part: Part): Fit | undefined =>
  literalFit(name, part) ?? (inOrder(name, part) ? { close: startsAlike(name, part) ? LETTERS : LOOSE } : undefined)

/** Where the part is in the name as it was typed: at a word's start, if it's at one anywhere. */
export function literalFit(name: Name, part: Part): Fit | undefined {
  const text = name[part.in]
  const first = text.indexOf(part.text)
  if (first < 0) return undefined
  if (part.text === "" || part.text.length === text.length) return { close: WHOLE, at: 0 }
  if (first === 0) return { close: START, at: 0 }
  for (let at = first; at > 0; at = text.indexOf(part.text, at + 1)) {
    if (!/[\p{L}\p{M}\p{N}]$/u.test(text.slice(0, at))) return { close: WORD, at }
  }
  // If the name starts with its first letter, its letters are in order from there, too.
  return { close: MIDDLE, at: first, ...(!startsAlike(name, part) && { vague: true }) }
}

/** Whether each word of the part has its letters in the name, in order, with others between them. `matchedIn` says where. */
export function inOrder(name: Name, part: Part): boolean {
  const text = name[part.in]
  return part.words.every((word) => {
    let from = 0
    for (const char of word) {
      const at = text.indexOf(char, from)
      if (at < 0) return false
      from = at + char.length
    }
    return true
  })
}

const startsAlike = (name: Name, part: Part): boolean =>
  name[part.in].startsWith(String.fromCodePoint(part.text.codePointAt(0)!))

/** The offsets in the name of what the part matched. */
export function matchedIn({ shown }: Name, part: Part, { at }: Fit): number[] {
  if (at === undefined) return [...matchPositions(shown, part.text) ?? new Set<number>()]
  return Array.from({ length: part.text.length }, (_, unit) => at + unit)
}

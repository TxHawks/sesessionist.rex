// Text helpers for the catalog and the filters: display hygiene, orderings, and what folds capitals and accents.
import { foldCase } from "../launch/fields.ts"

/** User text made safe to draw: every C0/C1 control and DEL becomes a space. */
export function sanitize(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
}

/**
 * Order by code point. JavaScript's own comparison is by
 * UTF-16 unit, which would put a supplementary icon (U+F0493) before a private
 * use one (U+E5FF). IDs can start with either.
 */
export function compareCodePoints(a: string, b: string): number {
  const left = Array.from(a)
  const right = Array.from(b)
  const shared = Math.min(left.length, right.length)
  for (let i = 0; i < shared; i++) {
    const difference = left[i]!.codePointAt(0)! - right[i]!.codePointAt(0)!
    if (difference !== 0) return difference
  }
  return left.length - right.length
}

/**
 * Text in which capitals don't count, one character for each: σ and ς are the same, as both have the capital Σ, but ß isn't
 * ss. With `foldCase`, it is.
 */
export function withoutCase(text: string): string {
  let same = ""
  for (const char of text) {
    const folded = foldCase(char)
    same += [...folded].length === 1 ? folded : char.toLowerCase()
  }
  return same
}

/** Lowercase one character at a time: on a whole string, a final Σ would become ς. Only for the folder screen's similar matches. */
export function lowerCase(text: string): string {
  let lower = ""
  for (const char of text) lower += char.toLowerCase()
  return lower
}

// Letters fzf also reads as their base letter, which don't decompose in Unicode.
const STROKED: Record<string, string> = {
  đ: "d", Đ: "D", ħ: "h", Ħ: "H", ı: "i", ł: "l", Ł: "L", ø: "o", Ø: "O", ß: "s", ŧ: "t", Ŧ: "T",
}

/** Latin letters without their accents, so `cafe` finds `café`. Other scripts are left alone. */
export function withoutAccents(text: string): string {
  if (/^[\x00-\x7f]*$/.test(text)) return text
  let plain = ""
  for (const char of text) {
    const base = STROKED[char] ?? char.normalize("NFD").charAt(0)
    plain += /[A-Za-z]/.test(base) ? base : char
  }
  return plain
}

/** Whether `text` ends in a letter or a digit. A word starts after anything else. */
export const endsInWord = (text: string): boolean => /[\p{L}\p{N}]$/u.test(text)

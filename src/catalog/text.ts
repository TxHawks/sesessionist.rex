// Text helpers for the catalog: display hygiene and orderings.

/** User text made safe to draw: every C0/C1 control and DEL becomes a space (A43). */
export function sanitize(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
}

/**
 * Order by code point, as Python and jq do. JavaScript's own comparison is by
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

/** Lowercase only A–Z, as jq's `ascii_downcase` does (A36). */
export function asciiLower(text: string): string {
  return text.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
}

/**
 * Unicode case folding for sorting, as Python's `str.casefold` does it (ß and ẞ → ss,
 * ς → σ). It goes code point by code point because `toLowerCase` on a whole string
 * depends on context (final sigma).
 */
export function caseFold(text: string): string {
  let folded = ""
  for (const char of text) {
    if (char === "ı") folded += char // it isn't an i, though its capital is I
    else if (/\p{Script=Cherokee}/u.test(char)) folded += char.toUpperCase() // the one script that folds to capitals
    else folded += char.toLowerCase().toUpperCase().toLowerCase() // the first step is for ẞ, whose capital is itself
  }
  return folded
}

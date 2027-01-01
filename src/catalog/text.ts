// Text helpers for the catalog: display hygiene and orderings.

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
